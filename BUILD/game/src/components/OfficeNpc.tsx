// 2304 室 NPC 站位圖層（T-12g）：與艾達走路精靈同一套 Y 軸深度遮擋（zIndex = 腳底 y）與立體陰影。
// 獨立透明 PNG（assets/office/npc_*.png）入庫後自動亮起；缺圖時顯示精緻剪影，零 404，不更動 bg_office_room_clean.webp。
// 點擊本人：交給場景走過去並觸發對話（onTalk）。
import { motion } from 'framer-motion'
import { ASSET, hasMedia } from './Media'
import type { P } from '../phases/Office25D'
import { H, W, Y_BOTTOM, Y_TOP } from '../phases/Office25D'

export type NpcKind = 'rainer' | 'milo'

/**
 * 站位（場景座標 1000 × 562.5；at＝圖層底緣中點，clipY＝桌緣遮擋線）：
 * rainer：坐於中央簡報桌北側正中，雙腿與椅腳自然收在桌緣（y=388）後方，目光落向地圖與文件
 * milo：站在東側技術工作台前（避開右下電梯矮牆、與艾達同比例）
 */
export const NPC_SPOT: Record<NpcKind, { at: P; approach: P; heightK: number; seated: boolean; clipY?: number; name: string }> = {
  rainer: { at: { x: 505, y: 442 }, approach: { x: 486, y: 528 }, heightK: 0.141, seated: true, clipY: 388, name: '賴納' },
  milo: { at: { x: 822, y: 362 }, approach: { x: 775, y: 368 }, heightK: 0.144, seated: false, name: '米洛' },
}

/** 2.5D 場景裡的人照原畫的比例畫（艾達 176 px、門 217 px），比平面版小；還留在 DOM 的賴納跟著縮，兩人才會一樣大 */
const IN_3D = 0.74

/** in3d：2.5D 場景開著。米洛由場景畫，這裡只留透明的點擊範圍；賴納沒有 2.5D 的圖，照樣用這一層，縮到同樣比例 */
export function OfficeNpc({ kind, stageW, onTalk, in3d = false }: { kind: NpcKind; stageW: number; onTalk: () => void; glow?: boolean; in3d?: boolean }) {
  const spot = NPC_SPOT[kind]
  const ghost = in3d && kind === 'milo'
  const fit = in3d ? IN_3D : 1
  const scale = 0.72 + (0.28 * (spot.at.y - Y_TOP)) / (Y_BOTTOM - Y_TOP)
  const h = Math.round(stageW * spot.heightK * scale * fit)
  const anchorY = spot.clipY ?? spot.at.y
  const tuck = spot.clipY !== undefined ? Math.max(0, Math.round(((spot.at.y - spot.clipY) / W) * stageW * fit)) : 0
  const boxH = spot.clipY !== undefined ? Math.max(1, h - tuck) : undefined
  const src = ASSET.npc(kind)
  const real = hasMedia(src)
  return (
    <div
      className={spot.clipY !== undefined ? 'absolute overflow-hidden px-3' : 'absolute'}
      style={{
        left: `${(spot.at.x / W) * 100}%`,
        top: `${(anchorY / H) * 100}%`,
        height: boxH,
        transform: 'translate(-50%, -100%)',
        zIndex: Math.round(anchorY) - (spot.clipY !== undefined ? 2 : 0),
        opacity: ghost ? 0 : undefined,
      }}
      data-testid={`npc-${kind}`}
      data-art={real ? 'png' : 'silhouette'}
    >
      {!spot.seated && <div className="pointer-events-none absolute left-1/2 h-[8px] w-[52%] -translate-x-1/2 rounded-[50%] bg-[#0B1117]/75 blur-[3px]" style={{ bottom: 0 }} />}
      <motion.button
        type="button"
        aria-label={`和${spot.name}說話`}
        title={`和${spot.name}說話`}
        onClick={(e) => {
          e.stopPropagation()
          // 點完就放掉焦點：接著的字幕要能用 Space 推（焦點留在按鈕上 Space 會被按鈕吃掉）
          e.currentTarget.blur()
          onTalk()
        }}
        className="relative block cursor-pointer transition-[filter] duration-200 hover:brightness-110 focus:outline-none"
        style={{ height: h }}
        animate={{ y: [0, spot.seated ? -0.6 : -1, 0] }}
        transition={{ repeat: Infinity, duration: spot.seated ? 4.4 : 3.4, ease: 'easeInOut' }}
      >
        {real ? (
          <img
            src={`./${src}`}
            alt={spot.name}
            draggable={false}
            className="h-full w-auto max-w-none"
            style={{ filter: 'brightness(0.92) contrast(1.03) drop-shadow(0 5px 7px rgba(0,0,0,0.6))' }}
          />
        ) : (
          <NpcSilhouette kind={kind} />
        )}
      </motion.button>
    </div>
  )
}

/** 剪影：墨藍身形＋琥珀側光；賴納銀灰短髮坐姿（雙手交疊在桌上），米洛站姿（綠耳機、平板） */
function NpcSilhouette({ kind }: { kind: NpcKind }) {
  const ink = '#1F2A33'
  const rim = 'rgba(215,149,99,0.6)'
  if (kind === 'rainer')
    return (
      <svg viewBox="0 0 60 64" className="h-full w-auto" aria-hidden>
        <path d="M8 64 C9 44 18 36 30 35 C42 36 51 44 52 64 Z" fill={ink} stroke={rim} strokeWidth="0.8" />
        <path d="M27 36 L30 50 L33 36 Z" fill="#3E4A52" />
        <rect x="26" y="27" width="8" height="9" fill={ink} />
        <ellipse cx="30" cy="20" rx="9.5" ry="11" fill={ink} stroke={rim} strokeWidth="0.8" />
        <path d="M20.5 17 C21 10 26 8 30 8 C35 8 39.5 10 39.5 17 C37 13 34 12 30 12 C26 12 23 13 20.5 17 Z" fill="#9AA0A4" opacity="0.8" />
        <path d="M14 60 C20 56 40 56 46 60 L46 64 L14 64 Z" fill="#2A3640" />
      </svg>
    )
  return (
    <svg viewBox="0 0 40 120" className="h-full w-auto" aria-hidden>
      <path d="M13 118 L15 76 L25 76 L27 118 L22 118 L20 86 L18 118 Z" fill="#18212A" />
      <path d="M9 80 C9 54 12 42 20 40 C28 42 31 54 31 80 Z" fill={ink} stroke={rim} strokeWidth="0.7" />
      <rect x="25" y="58" width="8" height="11" rx="1" fill="#3B4B57" transform="rotate(-12 29 63)" />
      <rect x="17.5" y="34" width="5" height="7" fill={ink} />
      <ellipse cx="20" cy="27" rx="7" ry="8.5" fill={ink} stroke={rim} strokeWidth="0.7" />
      <path d="M12.5 26 Q20 14 27.5 26" fill="none" stroke="#3E6B53" strokeWidth="1.6" />
      <path d="M13.5 23 C14 17 17 16 20 16 C24 16 26.5 18 26.5 23 C24 20 22 19.5 20 19.5 C17 19.5 15 20.5 13.5 23 Z" fill="#2D241E" />
    </svg>
  )
}
