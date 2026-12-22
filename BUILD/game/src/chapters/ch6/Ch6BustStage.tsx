// CH6 場七專用半身對話舞台（F11 七天後進辦公室、F12 01:40 處長室）。
// 依共用 DialogueStage 的視覺樣式在 ch6/ 自寫一份（不動共用元件）：
// 說話者亮起並微前移、另一側壓暗；底緣停在字幕帶上方；三人物頭大小齊平；
// 奧斯卡裁至胸口（不露手中報紙）、提奧多裁至 82%、芬克依方形頭像去背比例縮小對齊賴納。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { assetUrl } from './Plates'

export type EpBustId = 'ada_calm' | 'ada_smile' | 'oscar_crimson' | 'oscar_navy' | 'teodor' | 'rainer' | 'fink'
export type EpSpeaker = 'VERA' | 'OSCAR' | 'TEODOR' | 'RAINER' | 'FINK'

const NAME: Record<EpSpeaker, string> = {
  VERA: '艾達',
  OSCAR: '奧斯卡',
  TEODOR: '提奧多',
  RAINER: '賴納',
  FINK: '芬克',
}

/** 名字小牌副標：沿用 DialogueStage 現成的稱呼（芬克只有名字） */
const ROLE: Record<EpSpeaker, string> = {
  VERA: '分析師',
  OSCAR: '外勤',
  TEODOR: '前輩',
  RAINER: '處長',
  FINK: '',
}

interface BustSpec {
  src: string
  /** 原圖寬高比 */
  ratio: number
  /** 露出從上往下多少比例（1 = 全露；奧斯卡 0.74 不露報紙；提奧多 0.82） */
  cropTop: number
  /** 高度縮放，使各角色頭部大小約佔立繪高三分之一且彼此齊平 */
  scale: number
}

const SPEC: Record<EpBustId, BustSpec> = {
  ada_calm: { src: 'assets/portraits/bust_ada_calm.webp', ratio: 1024 / 1280, cropTop: 1, scale: 1.08 },
  ada_smile: { src: 'assets/portraits/bust_ada_smile.webp', ratio: 1122 / 1402, cropTop: 1, scale: 1.08 },
  oscar_crimson: { src: 'assets/portraits/bust_oscar_ep_crimson.webp', ratio: 1072 / 1467, cropTop: 0.74, scale: 0.96 },
  oscar_navy: { src: 'assets/portraits/bust_oscar_ep_navy.webp', ratio: 1072 / 1467, cropTop: 0.74, scale: 0.96 },
  teodor: { src: 'assets/portraits/bust_teodor_ep.webp', ratio: 1122 / 1402, cropTop: 0.82, scale: 1.02 },
  rainer: { src: 'assets/portraits/bust_rainer_calm.webp', ratio: 1024 / 1280, cropTop: 1, scale: 1.04 },
  fink: { src: 'assets/portraits/bust_fink_ep.webp', ratio: 1122 / 1402, cropTop: 1, scale: 1.06 },
}

export interface BustSlot {
  /** 切換角色時改變 key 以觸發進退場；同角色換表情維持同 key 避免跳動 */
  key: string
  speaker: EpSpeaker
  art: EpBustId
}

export function Ch6BustStage({
  left,
  right,
  speaking,
  morning = false,
}: {
  left: BustSlot
  right: BustSlot
  speaking: string | null
  /** 晨光 2304 室模式：不鋪厚重暗角、提高非說話者亮度至 0.82，保留冬日陽光與兩人清晰表情 */
  morning?: boolean
}) {
  const reduce = !!useReducedMotion()
  return (
    <div className="pointer-events-none absolute inset-0 z-[8]" data-testid="ch6-bust-stage" data-morning={morning ? '1' : '0'}>
      {/* 夜間：輕微暗角壓暗背景；晨光：僅保留最底部極柔漸層承托字幕，絕不破壞冬日陽光 */}
      <div
        className="absolute inset-0"
        style={{
          background: morning
            ? 'linear-gradient(180deg, transparent 74%, rgba(14,19,24,0.42) 100%)'
            : 'radial-gradient(72% 62% at 50% 42%, transparent 34%, rgba(8,12,17,0.48) 100%), linear-gradient(180deg, transparent 48%, rgba(8,12,17,0.52) 100%)',
        }}
      />
      <AnimatePresence mode="wait">
        <BustFigure key={left.key} side="left" slot={left} lit={speaking === left.speaker} morning={morning} reduce={reduce} />
      </AnimatePresence>
      <AnimatePresence mode="wait">
        <BustFigure key={right.key} side="right" slot={right} lit={speaking === right.speaker} morning={morning} reduce={reduce} />
      </AnimatePresence>
    </div>
  )
}

/** 立繪槽：底緣停在字幕帶正上方（bottom 134px） */
const SLOT_CLS = 'absolute bottom-[134px] h-[min(51vh,calc(100vh-268px))]'

function BustFigure({
  side,
  slot,
  lit,
  morning,
  reduce,
}: {
  side: 'left' | 'right'
  slot: BustSlot
  lit: boolean
  morning: boolean
  reduce: boolean
}) {
  const sp = SPEC[slot.art]
  const dir = side === 'left' ? 1 : -1
  const name = NAME[slot.speaker]
  const role = ROLE[slot.speaker]
  const dimFilter = morning ? 'brightness(0.82) saturate(0.92)' : 'brightness(0.42) saturate(0.7)'
  const litFilter = morning ? 'brightness(1.03) saturate(1.02)' : 'brightness(1) saturate(1)'
  return (
    <motion.div
      className={`${SLOT_CLS} ${side === 'left' ? 'left-[3.2vw]' : 'right-[3.2vw]'} flex items-end`}
      style={{ transformOrigin: side === 'left' ? '0% 100%' : '100% 100%' }}
      initial={reduce ? { opacity: 1, x: 0 } : { opacity: 0, x: -28 * dir }}
      animate={{
        opacity: 1,
        x: lit ? 10 * dir : 0,
        scale: sp.scale * (lit ? 1.02 : 0.98),
        filter: lit ? litFilter : dimFilter,
      }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -26 * dir }}
      transition={{ duration: reduce ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
      data-testid={`ch6-bust-${side}`}
      data-speaker={slot.speaker}
      data-art={slot.art}
      data-lit={lit ? '1' : '0'}
    >
      <div
        className="relative h-full overflow-hidden"
        style={{
          aspectRatio: `${sp.ratio / sp.cropTop}`,
          filter: morning ? 'drop-shadow(0 14px 22px rgba(22,16,10,0.44))' : 'drop-shadow(0 18px 26px rgba(0,0,0,0.65))',
        }}
      >
        <img
          src={assetUrl(sp.src)}
          alt={name}
          draggable={false}
          className="block w-full max-w-none select-none object-cover object-top"
          style={{ height: `${(1 / sp.cropTop) * 100}%` }}
        />
        <div className={`absolute bottom-2 ${side === 'left' ? 'left-2' : 'right-2'} flex items-baseline gap-2 bg-[#111A22]/88 px-2.5 py-1 shadow-lg`}>
          <span className="font-serif-tc text-[13px] font-bold tracking-[0.28em] text-[#F2ECE0]">{name}</span>
          {role && <span className="font-serif-tc text-[12px] tracking-[0.12em] text-[#8E9BA3]">{role}</span>}
        </div>
      </div>
    </motion.div>
  )
}
