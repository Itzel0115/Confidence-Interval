// 依 media_manifest.json 決定載入實圖或標註清楚的 SVG 佔位（佔位期零 404）。
import type { CSSProperties, ReactNode } from 'react'

const available = new Set<string>()
export function setMediaManifest(files: string[]) {
  available.clear()
  files.forEach((f) => available.add(f))
}
export const hasMedia = (path: string) => available.has(path)

export const ASSET = {
  portrait: (expr: string) => `assets/portraits/portrait_oscar_${expr}.png`,
  illustration: (id: string) => `assets/illustrations/${id}.png`,
  officeRoom: 'assets/office/bg_office_room_clean.png',
  officeCity: 'assets/office/bg_office_city_night.png',
  veraSprite: 'assets/office/sprite_vera_walk.png',
  poster: 'assets/ui/key_art_poster.png',
  titleScreen: 'assets/ui/bg_title_screen.jpg',
}

export const PANEL_INFO: Record<string, { id: string; title: string; desc: string }> = {
  il_sp1_01_platform: { id: 'A04', title: '鐘樓站 3 號月台', desc: '三個拿報紙的剪影＋柱後奧斯卡' },
  il_sp1_02_tram_lift: { id: 'A05', title: '7 號電車進站・車門口下手', desc: '綠圍巾擦肩＋遠端寬肩剪影回頭' },
  il_sp1_03_arcade_escape: { id: 'A09', title: '聖艾琳拱廊・安布拉後門', desc: '玻璃頂雨水、清潔工、琥珀門燈' },
  il_sp1_04_plaque_reveal: { id: 'A10', title: '咖啡館・撬開籌碼牌', desc: '奶油刀、記憶卡、子午線號徽記' },
}

interface PHProps {
  label: string
  sub?: string
  file?: string
  className?: string
  style?: CSSProperties
  tone?: 'cold' | 'warm' | 'dark'
  children?: ReactNode
}

/** 帶標註的佔位框：斜線紋理＋檔名，明確告知 QA 這是待替換美術。 */
export function Placeholder({ label, sub, file, className = '', style, tone = 'cold', children }: PHProps) {
  const bg = tone === 'warm' ? '#3a2e2a' : tone === 'dark' ? '#1a2127' : '#26313a'
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `repeating-linear-gradient(135deg, ${bg} 0 14px, #2c3740 14px 15px)`,
        ...style,
      }}
    >
      <div className="absolute inset-0 border border-dashed border-[#8FA1AB]/40 pointer-events-none" />
      {children}
      <div className="absolute left-2 bottom-2 right-2 text-[11px] leading-tight text-[#8FA1AB] pointer-events-none">
        <div className="text-[#E4DFD4]/80 font-medium">{label}</div>
        {sub && <div>{sub}</div>}
        {file && <div className="font-mono text-[10px] opacity-70">佔位 · {file}</div>}
      </div>
    </div>
  )
}

export function MediaImage({ path, alt, className = '', style, fallback }: {
  path: string
  alt: string
  className?: string
  style?: CSSProperties
  fallback: ReactNode
}) {
  if (!hasMedia(path)) return <>{fallback}</>
  return <img src={`./${path}`} alt={alt} className={className} style={style} draggable={false} />
}
