// 2304 室對話舞台（T-12g）：進入對話時，左右雙側半身大立繪取代左下小方框。
// 左＝艾達；右＝對應說話者（賴納／米洛／奧斯卡擴音／提奧多醫院聽筒）。輪到誰講話誰亮起並微微前移，另一側壓暗。
// 素材優先序：透明半身立繪 bust_{id}_{expr}.png → bust_{id}_calm.png → 既有高畫質肖像大相框（portrait_*.png）→ 精緻剪影相框。
// 全部經 media_manifest 判定，缺圖零 404；字幕層（z-55）永遠蓋在立繪之上，立繪底緣停在字幕帶上方。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useEngine } from '../engine'
import { SPEAKER_ZH } from './Comms'
import { ASSET, hasMedia } from './Media'

const BUST_ID: Record<string, string> = { VERA: 'ada', RAINER: 'rainer', MILO: 'milo', OSCAR: 'oscar', TEODOR: 'teodor', FINK: 'fink', VDB: 'vanderbilt', ROCHE: 'roche', NOOR: 'noor' }
const ROLE: Record<string, string> = { VERA: '分析師', RAINER: '處長', MILO: '技術官', OSCAR: '外勤', TEODOR: '前輩', FINK: '', VDB: '承保人', ROCHE: '船東', NOOR: '發牌員' }
/** 依各半身立繪取景裁切比例微調，讓三人對戲時臉部大小與視線高度自然一致 */
const BUST_SCALE: Record<string, number> = { VERA: 1.09, RAINER: 1.04, MILO: 0.96 }
const OSCAR_EXPR = new Set(['calm', 'listening', 'weary'])

/** 依台詞表情挑圖：bust_{id}_{expr} → bust_{id}_calm → 肖像大框 → null（剪影） */
function pickArt(speaker: string, expr: string): { src: string; bust: boolean } | null {
  const id = BUST_ID[speaker]
  if (!id) return null
  for (const e of [expr, 'calm']) {
    const p = ASSET.bust(id, e)
    if (hasMedia(p)) return { src: p, bust: true }
  }
  const portrait =
    speaker === 'OSCAR' ? ASSET.portrait(OSCAR_EXPR.has(expr) ? expr : 'calm') : speaker === 'TEODOR' ? ASSET.portraitById('teodor_phone') : speaker === 'VERA' ? null : ASSET.portraitById(id)
  if (portrait && hasMedia(portrait)) return { src: portrait, bust: false }
  return null
}

export function DialogueStage({ placeOf, hideRight }: { placeOf?: (speaker: string) => string | undefined; hideRight?: (speaker: string) => boolean }) {
  const eng = useEngine()
  const line = eng.line
  const active = !!line && (eng.speaking || eng.awaiting) && !eng.choice
  const [other, setOther] = useState<string | null>(null)
  const expr = useRef<Record<string, string>>({})
  const idleTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!line || !active) return
    expr.current[line.speaker] = line.expression ?? expr.current[line.speaker] ?? 'calm'
    if (line.speaker !== 'VERA') setOther(line.speaker)
  }, [line, active])
  // 對話結束 2.5 秒仍沒有下一句：清掉右側人物，下一段對話從空舞台開始
  useEffect(() => {
    if (active) {
      if (idleTimer.current) window.clearTimeout(idleTimer.current)
      idleTimer.current = null
      return
    }
    idleTimer.current = window.setTimeout(() => setOther(null), 2500)
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current)
    }
  }, [active])

  const speaking = line?.speaker ?? null
  const right = other && !(hideRight?.(other) ?? false) ? other : null
  return (
    <AnimatePresence>
      {active && (
        <motion.div key="stage" className="pointer-events-none absolute inset-0 z-[45]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }} data-testid="dialogue-stage">
          {/* 背景輕微暗角壓暗：讓立繪與字幕浮出，但仍看得見 2304 室 */}
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(70% 60% at 50% 42%, transparent 35%, rgba(8,12,17,0.55) 100%), linear-gradient(180deg, transparent 45%, rgba(8,12,17,0.5) 100%)' }}
          />
          <Bust side="left" speaker="VERA" expr={expr.current.VERA ?? 'calm'} lit={speaking === 'VERA'} />
          <AnimatePresence>{right && <Bust key={right} side="right" speaker={right} expr={expr.current[right] ?? 'calm'} lit={speaking === right} place={placeOf?.(right)} />}</AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 立繪槽：高約 49% 視窗、底緣停在字幕帶正上方（bottom 134px） */
const SLOT = 'absolute bottom-[134px] h-[min(49vh,calc(100vh-290px))]'

function Bust({ side, speaker, expr, lit, place }: { side: 'left' | 'right'; speaker: string; expr: string; lit: boolean; place?: string }) {
  const art = pickArt(speaker, expr)
  const dir = side === 'left' ? 1 : -1
  const name = SPEAKER_ZH[speaker as keyof typeof SPEAKER_ZH] ?? speaker
  const baseScale = art?.bust ? (BUST_SCALE[speaker] ?? 1) : 1
  return (
    <motion.div
      className={`${SLOT} ${side === 'left' ? 'left-[3vw]' : 'right-[3vw]'} flex items-end`}
      style={{ transformOrigin: side === 'left' ? '0% 100%' : '100% 100%' }}
      initial={{ opacity: 0, x: -24 * dir }}
      animate={{ opacity: 1, x: lit ? 10 * dir : 0, scale: baseScale * (lit ? 1.02 : 0.97), filter: lit ? 'brightness(1) saturate(1)' : 'brightness(0.42) saturate(0.7)' }}
      exit={{ opacity: 0, x: -18 * dir }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      data-testid={`bust-${side}`}
      data-speaker={speaker}
      data-lit={lit ? '1' : '0'}
      data-art={art ? (art.bust ? 'bust' : 'portrait') : 'silhouette'}
    >
      {art?.bust ? (
        <div className="relative h-full">
          <img src={`./${art.src}`} alt={name} draggable={false} className="h-full w-auto max-w-none object-contain object-bottom" style={{ filter: 'drop-shadow(0 18px 26px rgba(0,0,0,0.65))' }} />
          <NamePlate name={name} role={ROLE[speaker]} place={place} side={side} />
        </div>
      ) : (
        <div className="paper-sheet relative flex h-full flex-col p-[7px] pb-2 shadow-[0_22px_48px_rgba(0,0,0,0.7)]" style={{ aspectRatio: '4 / 5', rotate: side === 'left' ? '-0.8deg' : '0.8deg' }}>
          <div className="relative min-h-0 flex-1 overflow-hidden bg-[#141C24]">
            {art ? (
              <img src={`./${art.src}`} alt={name} draggable={false} className="h-full w-full object-cover object-[50%_20%]" />
            ) : (
              <BustSilhouette speaker={speaker} />
            )}
            <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 40px rgba(10,14,19,0.55)' }} />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2 px-1">
            <span className="font-serif-tc text-[13px] font-bold tracking-[0.3em] text-[#262E36]">{name}</span>
            <span className="truncate font-serif-tc text-[10.5px] tracking-[0.14em] text-[#665C50]">{place ?? ROLE[speaker]}</span>
          </div>
        </div>
      )}
    </motion.div>
  )
}

function NamePlate({ name, role, place, side }: { name: string; role?: string; place?: string; side: 'left' | 'right' }) {
  return (
    <div className={`absolute bottom-2 ${side === 'left' ? 'left-2' : 'right-2'} flex items-baseline gap-2 bg-[#111A22]/88 px-2.5 py-1 shadow-lg`}>
      <span className="font-serif-tc text-[13px] font-bold tracking-[0.28em] text-[#F2ECE0]">{name}</span>
      {(place ?? role) && <span className="font-serif-tc text-[10.5px] tracking-[0.12em] text-[#8E9BA3]">{place ?? role}</span>}
    </div>
  )
}

/** 缺圖時的精緻剪影：冷墨藍底、琥珀側光，依角色給一個可辨識的輪廓特徵 */
function BustSilhouette({ speaker }: { speaker: string }) {
  const ink = '#2A3640'
  const rim = 'rgba(215,149,99,0.55)'
  return (
    <svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id={`bg-${speaker}`} cx="65%" cy="28%" r="80%">
          <stop offset="0" stopColor="#2B3A46" />
          <stop offset="1" stopColor="#111921" />
        </radialGradient>
        <linearGradient id={`body-${speaker}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ink} />
          <stop offset="1" stopColor="#151D25" />
        </linearGradient>
      </defs>
      <rect width="200" height="250" fill={`url(#bg-${speaker})`} />
      {speaker === 'VERA' ? (
        <>
          {/* 艾達：墨藍呢絨外套、翻領、酒紅領巾、齊肩短髮側分 */}
          <path d="M16 250 C20 204 46 182 84 172 L100 200 L116 172 C154 182 180 204 184 250 Z" fill={`url(#body-${speaker})`} stroke={rim} strokeWidth="1.1" />
          <path d="M84 172 L72 214 L96 206 Z M116 172 L128 214 L104 206 Z" fill="#33424D" />
          <rect x="90" y="140" width="20" height="32" fill="#202A32" />
          <path d="M83 166 C92 176 108 176 117 166 L114 184 C107 191 93 191 86 184 Z" fill="#7A2926" />
          <path d="M103 186 L114 220 L100 214 Z" fill="#6A2321" />
          <ellipse cx="100" cy="114" rx="26" ry="33" fill="#26323B" />
          <path d="M66 136 C58 98 70 66 100 63 C132 62 146 94 138 136 C135 148 129 152 124 152 C127 128 122 104 106 94 C96 106 82 110 72 108 C71 124 72 142 78 152 C71 150 67 144 66 136 Z" fill="#0F151B" />
          <path d="M124 152 C129 152 135 148 138 136 C146 94 132 62 100 63" fill="none" stroke={rim} strokeWidth="1.2" />
        </>
      ) : (
        /* 肩與外套 */
        <path d="M22 250 C26 196 52 176 100 172 C148 176 174 196 178 250 Z" fill={`url(#body-${speaker})`} stroke={rim} strokeWidth="1.2" />
      )}
      {speaker === 'RAINER' && <path d="M92 174 L100 214 L108 174 Z" fill="#3E4A52" />}
      {speaker === 'MILO' && <path d="M62 120 Q100 70 138 120" fill="none" stroke="#3E6B53" strokeWidth="5" opacity="0.85" />}
      {speaker !== 'VERA' && (
        <>
          {/* 頸與頭 */}
          <rect x="88" y="146" width="24" height="30" fill={ink} />
          <ellipse cx="100" cy="118" rx="31" ry="38" fill={ink} stroke={rim} strokeWidth="1.2" />
        </>
      )}
      {speaker === 'RAINER' && <path d="M70 104 C72 82 88 74 100 74 C116 74 130 84 130 104 C122 92 112 88 100 88 C88 88 78 92 70 104 Z" fill="#8A9095" opacity="0.7" />}
    </svg>
  )
}
