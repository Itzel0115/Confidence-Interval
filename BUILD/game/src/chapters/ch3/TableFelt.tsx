// CH3 主賭廳的袖扣鏡頭畫面（Wave12）：A70 空桌底圖，上面一層一層放實際牌局的牌（A71、A74～A77）、
// 推出去的籌碼（A72、A78、A79）和奧斯卡戴戒指的右手（A73）。全部放在同一個底圖座標系裡，
// 跟底圖共用同一個鏡頭（緩推＋推注時的前頓），所以不會底圖在動而牌或籌碼在漂。
// 敲杯那一手鏡頭被老先生的粗花呢（A80）整幅擋住。
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { LivingComicFrame } from '../../components/Comic'
import type { Card } from './core'
import { CARD_H, CARD_W, SLOT_DX, WORLD_H, WORLD_W, feltMatrix3d, feltSlots, stacksFor } from './felt'
import type { FeltSlot, FeltState } from './felt'
import { Ch3Plate } from './Plates'

const DIR = 'assets/ch3table/'
export const TABLE_SRC = `${DIR}ch3_table_clean.webp`
const SUIT_SRC: Record<string, string> = {
  錨: `${DIR}ch3_card_anchor.webp`,
  鷗: `${DIR}ch3_card_gull.webp`,
  鐘: `${DIR}ch3_card_bell.webp`,
  鑰: `${DIR}ch3_card_key.webp`,
}
const BACK_SRC = `${DIR}ch3_card_back.webp`
const HAND_SRC = `${DIR}ch3_cuff_push_ring.webp`
const TWEED_SRC = `${DIR}ch3_tweed_occlusion.webp`
/** 籌碼塔：0＝墨藍矮、1＝墨藍中、2＝酒紅高（顏色不代表面額，注越大塔越多越高） */
const CHIPS = [
  { src: `${DIR}ch3_chips_navy_short.webp`, h: 768, base: 744 },
  { src: `${DIR}ch3_chips_navy_medium.webp`, h: 1000, base: 976 },
  { src: `${DIR}ch3_chips_burgundy_tall.webp`, h: 1240, base: 1216 },
]
const CHIP_IMG_W = 768
/** 塔身在圖裡的左右範圍（四周留透明邊） */
const CHIP_X0 = 43
const CHIP_X1 = 724

/** 牌在場景裡的光：A37 原畫上的牌比原圖暗、略灰，照那個亮度壓下來 */
const CARD_LIGHT = 'brightness(0.74) saturate(0.86) contrast(1.02)'

// ---------------------------------------------------------------- 舞台
/** 底圖座標系（1672×941）縮放到父層的寬度；父層就是 LivingComicFrame 裡跟著緩推一起縮放的那一層 */
function World({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setS(el.clientWidth / WORLD_W)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {s > 0 && (
        <div className="absolute left-0 top-0" style={{ width: WORLD_W, height: WORLD_H, transform: `scale(${s})`, transformOrigin: '0 0' }}>
          {children}
        </div>
      )}
    </div>
  )
}

export interface PushView {
  stack: { amt: number } | null
  push: { amt: number; id: number } | null
  /** 開牌之後收付：lose＝發牌員把推出去的籌碼收走；win＝賠的那一疊推過來，連本帶利收回奧斯卡手邊 */
  settle?: 'lose' | 'win' | null
  /** 第 6 手：見習發牌員多推過來的那一枚（out＝推過來停著；back＝奧斯卡的手把它推回去） */
  extra?: 'out' | 'back' | null
}
/** 鏡頭推近：底圖座標上的焦點與倍率（第 8 手推近見習發牌員按在牌盒上的手） */
export interface CamZoom {
  x: number
  y: number
  k: number
}
/** A70 上見習發牌員按在牌盒上的那隻手（底圖座標） */
export const SHOE_HAND: CamZoom = { x: 1500, y: 400, k: 2.1 }
/** 第 6 手見習發牌員多推過來的那一枚（底圖座標；焦點放在那一枚正下方的桌緣，推近之後那一枚整個在畫面裡、下緣不留空）：同一個推近做法 */
export const EXTRA_CHIP: CamZoom = { x: 960, y: 935, k: 2.5 }

/**
 * 主賭廳的鏡頭畫面。kenBurns＝緩推幅度（寬版 0.025、窄版 0.03，跟原本一樣）。
 * 推注那一刻整個鏡頭（底圖＋牌＋籌碼＋手）一起往前頓一下：袖扣攝影機就戴在推注的那隻手上。
 */
/** 窄版（直的欄位）取景：以兩張牌之間為中心，不要把左牌切掉 */
const NARROW_CROP = { x: 0.27, y: 0, w: 0.4, h: 1 }

export function TableStage({ felt, tide, chips, kenBurns, narrow = false, zoom = null, children }: { felt?: FeltState; tide: Card | null; chips: PushView; kenBurns: number; narrow?: boolean; zoom?: CamZoom | null; children?: ReactNode }) {
  const reducedZ = useReducedMotion()
  const z = zoom ?? { x: WORLD_W / 2, y: WORLD_H / 2, k: 1 }
  return (
    <motion.div
      className="absolute inset-0"
      style={{ transformOrigin: `${(z.x / WORLD_W) * 100}% ${(z.y / WORLD_H) * 100}%` }}
      initial={false}
      animate={{ scale: z.k }}
      transition={{ duration: reducedZ ? 0 : 0.9, ease: [0.3, 0.7, 0.3, 1] }}
      data-testid="cam-zoom"
      data-zoom={zoom ? 'in' : 'out'}
    >
      <TableStageInner felt={felt} tide={tide} chips={chips} kenBurns={kenBurns} narrow={narrow}>
        {children}
      </TableStageInner>
    </motion.div>
  )
}
function TableStageInner({ felt, tide, chips, kenBurns, narrow = false, children }: { felt?: FeltState; tide: Card | null; chips: PushView; kenBurns: number; narrow?: boolean; children?: ReactNode }) {
  const scale = useMotionValue(1)
  const y = useMotionValue('0%')
  const pushId = chips.push?.id ?? 0
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!pushId || reduced) return
    const ease = [0.2, 0.9, 0.25, 1] as const
    const a = animate(scale, [1.045, 1], { duration: 0.75, ease })
    const b = animate(y, ['1.6%', '0%'], { duration: 0.75, ease })
    return () => {
      a.stop()
      b.stop()
    }
  }, [pushId, reduced, scale, y])
  return (
    <motion.div className="absolute inset-0" style={{ scale, y }} data-testid="table-stage">
      <LivingComicFrame src={TABLE_SRC} kenBurns={kenBurns} crop={narrow ? NARROW_CROP : undefined} rain="none" className="absolute inset-0 h-full w-full" fallback={<Ch3Plate id="il_sp3_01_main_hall" kenBurns={kenBurns} className="absolute inset-0 h-full w-full" />}>
        <World>
          {felt && <FeltCards felt={felt} tide={tide} />}
          <ChipPush stack={chips.stack} push={chips.push} settle={chips.settle} reduced={!!reduced} />
          {chips.extra && <ExtraChip phase={chips.extra} reduced={!!reduced} />}
        </World>
      </LivingComicFrame>
      {children}
    </motion.div>
  )
}

// ---------------------------------------------------------------- 牌
function FeltCards({ felt, tide }: { felt: FeltState; tide: Card | null }) {
  const slots = feltSlots(felt, tide)
  return (
    <div
      className="absolute left-0 top-0"
      style={{ width: 1, height: 1, transform: feltMatrix3d(), transformOrigin: '0 0' }}
      data-testid="felt-cards"
      data-cam={felt.camOff ? 'off' : 'on'}
      data-cards={slots.map((s) => (s.face ? `${s.face.s}${s.face.r}` : '背')).join(' ')}
    >
      <AnimatePresence initial={false}>
        {slots.map((s) => (
          <FeltCard key={s.id} s={s} tide={tide} />
        ))}
      </AnimatePresence>
    </div>
  )
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const

/**
 * 一張躺在絨布上的牌。位置用桌面座標（左牌位 x=0、右牌位 x=SLOT_DX）；翻面是沿牌的長軸壓扁再展開。
 * 右牌位等著的牌背翻開時就地翻；死潮重翻那種剛從牌盒發出來就要翻開的，邊滑出來邊翻（快轉時一張只停三百多毫秒）。
 */
function FeltCard({ s, tide }: { s: FeltSlot; tide: Card | null }) {
  const x = s.slot * SLOT_DX
  const face = s.face
  const k = face ? `${face.s}${face.r}` : 'back'
  const dead = !!(face && tide && s.slot === 1 && face.r === tide.r)
  useEffect(() => {
    if (face) audio.cardFlip(dead)
  }, [k, dead]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div
      className="absolute left-0 top-0"
      style={{ width: CARD_W, height: CARD_H }}
      initial={{ x: x + 620, y: -760, opacity: 0 }}
      animate={{ x, y: 0, opacity: 1 }}
      exit={{ x: x - 60, y: -480, opacity: 0, transition: { duration: 0.3, ease: [0.4, 0, 0.7, 0.2], opacity: { duration: 0.16, ease: 'easeIn' } } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      data-testid={`felt-slot-${s.slot}`}
      data-face={face ? `${face.s}${face.r}` : '背'}
    >
      {/* 接觸陰影：牌貼著絨布，往鏡頭那側落一點 */}
      <div className="absolute" style={{ left: 34, top: 54, width: CARD_W - 40, height: CARD_H - 50, background: 'rgba(2,6,5,0.62)', borderRadius: 40, filter: 'blur(16px)' }} />
      <AnimatePresence mode="wait">
        <motion.div
          key={k}
          className="absolute inset-0"
          style={{ transformOrigin: '50% 50%' }}
          initial={{ scaleX: 0.02 }}
          animate={{ scaleX: 1 }}
          exit={{ scaleX: 0.02 }}
          transition={{ duration: 0.085, ease: 'easeInOut' }}
        >
          <img src={`./${face ? SUIT_SRC[face.s] : BACK_SRC}`} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" style={{ filter: CARD_LIGHT }} />
          {face && (
            <span
              className="absolute font-serif-tc font-bold leading-none"
              style={{ left: 74, top: 46, fontSize: 236, color: '#252B34', opacity: 0.92 }}
              data-testid="felt-rank"
            >
              {face.r}
            </span>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

// ---------------------------------------------------------------- 籌碼與手
/** 落點（底圖座標，塔底中心）：右牌位右前方那塊空絨布。第一座在最前面（手碰的就是它），其餘往右後方排，不壓到牌 */
const SPOTS = [
  { x: 1172, y: 858 },
  { x: 1272, y: 822 },
  { x: 1214, y: 776 },
]
/** 落點上的塔寬（底圖座標 px） */
const TOWER_W = 128
const CHIP_K = TOWER_W / (CHIP_X1 - CHIP_X0)
/** 還在奧斯卡手邊：離鏡頭近，大而略糊，塔底在畫面下緣外 */
const HOLD = { dy: 96, scale: 1.55 }
/** 手：A73 原圖座標上，食指與中指指尖之間那一點；碰籌碼塔就是這一點碰 */
const TIP = { x: 318, y: 318 }
const HAND_K = 0.6
const PUSH_S = 1.05

function towerBox(ci: number) {
  const c = CHIPS[ci]
  const w = CHIP_IMG_W * CHIP_K
  const h = c.h * CHIP_K
  return { w, h, baseX: ((CHIP_X0 + CHIP_X1) / 2) * CHIP_K, baseY: c.base * CHIP_K }
}

function ChipPush({ stack, push, settle = null, reduced }: PushView & { reduced: boolean }) {
  const cur = push ?? stack
  if (!cur) return null
  const ids = stacksFor(cur.amt)
  const pushed = !!push
  // 手碰的那一座：最前面那座（SPOTS[0]），指尖貼在它朝鏡頭那一面、塔身下半
  const near = { ci: ids[0], sp: SPOTS[0] }
  const nb = towerBox(near.ci)
  const touchAt = (k: number, dy: number) => ({ x: near.sp.x + nb.w * 0.06 * k, y: near.sp.y + dy - Math.min(nb.h * 0.3, 70) * k })
  const t0 = touchAt(HOLD.scale, HOLD.dy)
  const t1 = touchAt(1, 0)
  const D = PUSH_S
  const times = [0, 0.24, 0.52, 0.62, 1]
  const tower = (ci: number, i: number, key: string, dx = 0) => {
    const sp = SPOTS[i]
    const b = towerBox(ci)
    const hold = { x: 0, y: HOLD.dy, scale: HOLD.scale, filter: 'blur(2.4px)' }
    const land = { x: 0, y: 0, scale: 1, filter: 'blur(0px)' }
    return (
      <motion.div
        key={key}
        className="absolute"
        style={{ left: sp.x + dx - b.baseX, top: sp.y - b.baseY, width: b.w, height: b.h, transformOrigin: `${b.baseX}px ${b.baseY}px` }}
        initial={pushed ? hold : { ...hold, y: HOLD.dy + 120, opacity: 0 }}
        animate={
          pushed
            ? reduced
              ? land
              : { x: [0, 0, 0], y: [HOLD.dy, HOLD.dy, 0], scale: [HOLD.scale, HOLD.scale, 1], filter: ['blur(2.4px)', 'blur(2.4px)', 'blur(0px)'] }
            : { ...hold, opacity: 1 }
        }
        transition={pushed ? (reduced ? { duration: 0 } : { duration: D * 0.52, times: [0, 0.24 / 0.52, 1], ease: 'easeInOut' }) : { duration: 0.28, delay: i * 0.05 }}
        data-testid="chip-tower"
      >
        {/* 接觸陰影：塔底一圈，落定時收緊 */}
        <motion.div
          className="absolute"
          style={{ left: b.baseX - b.w * 0.5, top: b.baseY - b.w * 0.16, width: b.w, height: b.w * 0.32, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, rgba(2,5,6,0.88), rgba(2,5,6,0) 70%)' }}
          initial={false}
          animate={{ opacity: pushed ? 0.95 : 0.4, scaleX: pushed ? 1.08 : 1.5 }}
          transition={{ duration: 0.4, delay: pushed && !reduced ? D * 0.4 : 0 }}
        />
        <img src={`./${CHIPS[ci].src}`} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" style={{ filter: 'brightness(0.86)' }} />
      </motion.div>
    )
  }
  // 收付：輸了整疊往發牌員那邊滑走；贏了發牌員先把賠的那一疊推過來，兩疊一起收回奧斯卡手邊
  const live = pushed && settle
  const layer = !live
    ? { x: 0, y: 0, scale: 1, opacity: 1 }
    : settle === 'lose'
      ? { x: 150, y: -330, scale: 0.55, opacity: 0 }
      : { x: -40, y: 300, scale: 1.5, opacity: 0 }
  const layerT = !live || reduced ? { duration: 0 } : settle === 'lose' ? { duration: 0.7, ease: 'easeIn' as const } : { duration: 0.55, delay: 0.75, ease: 'easeIn' as const }
  return (
    <div className="absolute inset-0" data-testid="chip-push" data-pushed={pushed ? 1 : 0} data-towers={ids.length} data-settle={live ? settle : 'none'}>
      <motion.div className="absolute inset-0" style={{ transformOrigin: `${SPOTS[0].x}px ${SPOTS[0].y}px` }} initial={false} animate={layer} transition={layerT}>
        {ids.map((ci, i) => tower(ci, i, `${pushed ? push!.id : 'hold'}-${i}`))}
        {live &&
          settle === 'win' &&
          ids.map((ci, i) => {
            const sp = SPOTS[i]
            const b = towerBox(ci)
            return (
              <motion.div
                key={`pay-${push!.id}-${i}`}
                className="absolute"
                style={{ left: sp.x - PAY_DX - b.baseX, top: sp.y - b.baseY, width: b.w, height: b.h, transformOrigin: `${b.baseX}px ${b.baseY}px` }}
                initial={reduced ? false : { x: 170, y: -320, scale: 0.6, opacity: 0 }}
                animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                data-testid="chip-payout"
              >
                <img src={`./${CHIPS[ci].src}`} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" style={{ filter: 'brightness(0.86)' }} />
              </motion.div>
            )
          })}
      </motion.div>
      {pushed && !reduced && (
        <motion.img
          key={`hand-${push!.id}`}
          src={`./${HAND_SRC}`}
          alt=""
          draggable={false}
          className="absolute select-none"
          style={{ left: 0, top: 0, width: WORLD_W * HAND_K, height: WORLD_H * HAND_K, transformOrigin: `${TIP.x * HAND_K}px ${TIP.y * HAND_K}px`, filter: 'brightness(0.9)' }}
          data-testid="push-hand"
          initial={{ x: t0.x - TIP.x * HAND_K + 620, y: t0.y - TIP.y * HAND_K + 420, scale: 1.12 }}
          animate={{
            x: [t0.x + 620, t0.x, t1.x, t1.x, t1.x + 760].map((v) => v - TIP.x * HAND_K),
            y: [t0.y + 420, t0.y, t1.y, t1.y + 6, t1.y + 520].map((v) => v - TIP.y * HAND_K),
            scale: [1.12, 1.1, 0.9, 0.9, 1.05],
          }}
          transition={{ duration: D, times, ease: ['easeOut', 'easeInOut', 'easeOut', 'easeIn'] }}
        />
      )}
    </div>
  )
}
/** 賠的那一疊落在押注那一疊左邊多少（底圖座標） */
const PAY_DX = 170

/**
 * 第 6 手見習發牌員多推過來的一枚：只取矮塔最底下那一枚（不畫新圖）。
 * out＝從發牌員那邊滑過來，停在籌碼旁邊；back＝奧斯卡的手伸進來，把它推回發牌員那邊。
 */
const EXTRA_AT = { x: 960, y: 908 }
/** 矮塔原圖最上面那一枚（含頂面）：圖上 y 25 到 200 */
const ONE_CHIP = { y0: 25, y1: 200 }
/** 離鏡頭近一點，比桌上的塔大一些 */
const EXTRA_K = 1.45
function ExtraChip({ phase, reduced }: { phase: 'out' | 'back'; reduced: boolean }) {
  const k = CHIP_K * EXTRA_K
  const w = CHIP_IMG_W * k
  const chipH = (ONE_CHIP.y1 - ONE_CHIP.y0) * k
  const box = { left: EXTRA_AT.x - w / 2, top: EXTRA_AT.y - chipH, width: w, height: chipH }
  const away = { x: 190, y: -330, scale: 0.6, opacity: 0 }
  const tip = { x: EXTRA_AT.x + w * 0.1, y: EXTRA_AT.y - chipH * 0.5 }
  return (
    <div className="absolute inset-0" data-testid="extra-chip" data-phase={phase}>
      <motion.div
        className="absolute overflow-hidden"
        style={{ ...box, transformOrigin: '50% 100%' }}
        initial={phase === 'out' && !reduced ? away : false}
        animate={phase === 'out' ? { x: 0, y: 0, scale: 1, opacity: 1 } : away}
        transition={reduced ? { duration: 0 } : phase === 'out' ? { duration: 0.6, ease: 'easeOut' } : { duration: 0.7, delay: 0.45, ease: 'easeInOut' }}
      >
        <img
          src={`./${CHIPS[0].src}`}
          alt=""
          draggable={false}
          className="absolute left-0 select-none"
          style={{ width: w, height: CHIPS[0].h * k, top: -ONE_CHIP.y0 * k, filter: 'brightness(0.86)' }}
        />
      </motion.div>
      {phase === 'back' && !reduced && (
        <motion.img
          src={`./${HAND_SRC}`}
          alt=""
          draggable={false}
          className="absolute select-none"
          style={{ left: 0, top: 0, width: WORLD_W * HAND_K, height: WORLD_H * HAND_K, transformOrigin: `${TIP.x * HAND_K}px ${TIP.y * HAND_K}px`, filter: 'brightness(0.9)' }}
          data-testid="extra-hand"
          initial={{ x: tip.x + 520 - TIP.x * HAND_K, y: tip.y + 420 - TIP.y * HAND_K, scale: 1.1 }}
          animate={{
            x: [tip.x + 520, tip.x, tip.x + 190 * 0.5, tip.x + 640].map((v) => v - TIP.x * HAND_K),
            y: [tip.y + 420, tip.y, tip.y - 160, tip.y + 480].map((v) => v - TIP.y * HAND_K),
            scale: [1.1, 0.95, 0.8, 1.05],
          }}
          transition={{ duration: 1.6, times: [0, 0.3, 0.6, 1], ease: ['easeOut', 'easeInOut', 'easeIn'] }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- 粗花呢
/** 敲杯那一手：老先生探過身來，袖扣鏡頭整個被粗花呢擋住。整幅不透光。 */
export function Tweed({ className = '', dings = 0 }: { className?: string; dings?: number }) {
  return (
    <div
      className={`absolute inset-0 flex items-end justify-center pb-4 ${className}`}
      style={{ backgroundColor: '#241C16', backgroundImage: `url(./${TWEED_SRC})`, backgroundSize: 'cover', backgroundPosition: '62% 50%' }}
      data-testid="cam-blocked"
    >
      {dings > 0 && <Dings key={dings} />}
      <span className="bg-[#0D141A]/80 px-2 py-0.5 font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">畫面被西裝擋住</span>
    </div>
  )
}

/** 敲杯聲看得見的那一半：跟 audio.glassTap(2) 同一個時間點（0.05 秒、0.665 秒）各浮出一個「叮」和一圈杯子的波紋 */
export const DING_AT = [0.05, 0.665]
function Dings() {
  const reduced = useReducedMotion()
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="tap-dings">
      {DING_AT.map((d, i) => (
        <div key={i} className="absolute" style={{ left: `${40 + i * 18}%`, top: `${36 + i * 6}%` }}>
          <motion.span
            className="absolute -left-10 -top-10 block h-20 w-20 rounded-full border-2 border-[#F2E6C8]/80"
            initial={{ scale: 0.2, opacity: 0 }}
            animate={reduced ? { scale: 1, opacity: 0.6 } : { scale: [0.2, 1.6], opacity: [0.9, 0] }}
            transition={{ delay: d, duration: 1.1, ease: 'easeOut' }}
          />
          <motion.span
            className="absolute -left-6 -top-5 block whitespace-nowrap bg-[#0D141A]/70 px-2 font-serif-tc text-[22px] font-bold tracking-[0.1em] text-[#F2E6C8]"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: d, duration: 0.18 }}
            data-testid="tap-ding"
          >
            叮
          </motion.span>
        </div>
      ))}
    </div>
  )
}
