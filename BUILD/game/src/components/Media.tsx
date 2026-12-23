// 依 media_manifest.json 決定載入實圖或標註清楚的 SVG 佔位（佔位期零 404）。
import type { CSSProperties, ReactNode } from 'react'

const available = new Set<string>()
export function setMediaManifest(files: string[]) {
  available.clear()
  files.forEach((f) => available.add(f))
}
export const hasMedia = (path: string) => available.has(path)

export const ASSET = {
  portrait: (expr: string) => `assets/portraits/portrait_oscar_${expr}.webp`,
  /** CH2 起的配角頭像：rainer（A15）、milo（A16）、teodor_phone（A17 醫院聽筒意象）；CH3：vanderbilt（A34）、roche（A35）、noor（A36） */
  portraitById: (id: 'rainer' | 'milo' | 'teodor_phone' | 'vanderbilt' | 'roche' | 'noor' | 'sabine' | 'dask' | 'pell' | string) => `assets/portraits/portrait_${id}.webp`,
  illustration: (id: string) => `assets/illustrations/${id}.webp`,
  /** 《逆轉裁判》風對話舞台的透明半身立繪：bust_{ada|rainer|milo|oscar|teodor}_{calm|stern|listening|weary|flustered}.png */
  bust: (id: string, expr: string) => `assets/portraits/bust_${id}_${expr}.webp`,
  /** 2304 室 NPC 站位透明圖層（賴納坐簡報桌、米洛站技術台） */
  npc: (id: 'rainer' | 'milo') => (id === 'rainer' ? 'assets/office/npc_rainer_briefing.webp' : 'assets/office/npc_milo_tech.webp'),
  officeRoom: 'assets/office/bg_office_room_clean.webp',
  officeCity: 'assets/office/bg_office_city_night.webp',
  veraSprite: 'assets/office/sprite_vera_walk.webp',
  /** 2.5D 辦公室：艾達八方向走路圖（5 列 × 4 欄）、米洛站姿，各附一張受光用的法線圖 */
  adaWalk8: 'assets/office/sprite_ada_walk8.webp',
  adaWalk8Normal: 'assets/office/sprite_ada_walk8_normal.webp',
  miloStand: 'assets/office/sprite_milo_stand.webp',
  miloStandNormal: 'assets/office/sprite_milo_stand_normal.webp',
  poster: 'assets/ui/key_art_poster.webp',
  titleScreen: 'assets/ui/bg_title_screen.jpg',
}

export const PANEL_INFO: Record<string, { id: string; title: string; desc: string }> = {
  il_sp1_01_platform: { id: 'A04', title: '鐘樓站 3 號月台', desc: '三個拿報紙的剪影＋柱後奧斯卡' },
  il_sp1_02_tram_lift: { id: 'A05', title: '7 號電車進站・車門口下手', desc: '綠圍巾擦肩＋遠端寬肩剪影回頭' },
  il_sp1_03_arcade_escape: { id: 'A09', title: '聖艾琳拱廊・安布拉後門', desc: '玻璃頂雨水、清潔工、琥珀門燈' },
  il_sp1_04_plaque_reveal: { id: 'A10', title: '咖啡館・撬開籌碼牌', desc: '奶油刀、記憶卡、子午線號徽記' },
  il_sp2_01_meridian_ship: { id: 'A18', title: '九號碼頭・子午線號', desc: '雨夜遠景、三支煙囪（最右一支是裝飾）' },
  il_sp2_02_briefing_desk: { id: 'A19', title: '二三零四室・簡報桌', desc: '三疊紙本、兩支排平的鋼筆、記憶卡' },
  il_sp2_03_drawer_dice: { id: 'A20', title: '提奧多的抽屜', desc: '黃銅鑰匙、迴紋針、深紅二十面骰' },
  il_sp2_04_tie_crimson: { id: 'A21', title: '白鴿洗衣店樓上・酒紅', desc: '鏡前繫上酒紅絲質領帶' },
  il_sp2_05_tie_navy: { id: 'A22', title: '白鴿洗衣店樓上・深藍', desc: '鏡前改繫深藍針織領帶' },
  il_sp3_01_main_hall: { id: 'A37', title: '子午線號・大賭廳五號桌', desc: '綠絨潮線桌俯角、籌碼與見習發牌員的手' },
  il_sp3_02_eight_nine: { id: 'A38', title: '八上面的九', desc: '綠絨上一張八，一隻手翻開九，桌邊一圈人影' },
  il_sp3_03_roche_door_crimson: { id: 'A39', title: '藍廳門口的羅許・酒紅', desc: '羅許替奧斯卡拉開門，酒紅領帶' },
  il_sp3_03_roche_door_navy: { id: 'A40', title: '藍廳門口的羅許・深藍', desc: '羅許替奧斯卡拉開門，深藍領帶' },
  il_sp3_04_blue_room: { id: 'A41', title: '藍廳對潮', desc: '深藍牆面、單桌、努兒與范德堡夫人' },
  il_sp3_05_lady_chip: { id: 'A42', title: '范德堡夫人立轉籌碼', desc: '戴戒指的手讓一枚籌碼在綠絨上旋轉' },
  il_sp3_06_deck_night: { id: 'A43', title: '子午線號夜色甲板', desc: '奧斯卡傳來的甲板照片：欄杆、霧裡的碼頭燈' },
  il_sp4_01_library: { id: 'A47', title: '子午線號七層圖書室', desc: '投影光柱裡的薩賓娜、皮椅與書牆' },
  il_sp4_02_night_train: { id: 'A48', title: '雨夜 N37 過倫德鐵橋', desc: '暴雨裡衝過鐵橋的夜車車窗燈' },
  il_sp4_03_aalto_gangway: { id: 'A49', title: '兩位阿爾托博士', desc: '雨中登船口扶眼鏡的真博士' },
  il_sp4_04_service_corridor: { id: 'A50', title: '第二條走廊', desc: '船員巷子、不鏽鋼檯面與防火門' },
  il_sp4_05_gangway_guards: { id: 'A51', title: '登船口不動的人', desc: '雨中登船口靜止的剪影' },
  il_sp4_06_drawbridge: { id: 'A52', title: '鹽倉開合橋', desc: '柵欄橫桿擦過老轎車後車廂' },
  il_sp4_07_funicular_doors: { id: 'A53', title: '末班纜車', desc: '車門合上，玻璃外的手' },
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
