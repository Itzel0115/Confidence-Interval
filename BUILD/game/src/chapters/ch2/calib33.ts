// CH2 校準段（CH2_053～083）的定稿接線：選項文字、實際會播的句子、停播清單。
// Ch2Workstation 的演出照這裡播；npm run check 用同一份清單驗停播與稱呼。
import type { ChoiceOption } from '../../engine'

/** 定稿停播：句子留在劇本檔，任何路線都不播 */
export const CH2_MUTED = ['CH2_B030b', 'CH2_055B', 'CH2_073', 'CH2_074'] as const

/** 「回奧斯卡」：選項 B 接的是舊 054，跟著 055B 停用 */
export const CALIB_ASK: ChoiceOption[] = [
  { id: 'A', label: '「我算完再告訴你。」' },
  { id: 'C', label: '「你猜你說別人在說謊，十次會對幾次？」' },
]
export const CALIB_FIVE: ChoiceOption[] = [
  { id: 'A', label: '「可以直接當 5 倍用。」' },
  { id: 'B', label: '「還不能直接用。」' },
]
export const TIE_OPTIONS: ChoiceOption[] = [
  { id: 'A', label: '「酒紅色絲質的。」' },
  { id: 'B', label: '「深藍色針織的。」' },
  { id: 'C', label: '「你自己挑吧。」' },
]

export const CALIB_LINES = {
  open: ['CH2_053', 'CH2_054'],
  ask: { A: 'CH2_055A', C: 'CH2_055C' } as Record<'A' | 'C', string>,
  fiveB: 'CH2_056B_PRE',
  five: ['CH2_056', 'CH2_057'],
  unfold: 'CH2_058',
  check: ['CH2_059', 'CH2_060', 'CH2_061', 'CH2_062', 'CH2_063', 'CH2_064'],
  wrongFirst: 'CH2_065',
  ci: 'CH2_066',
  forest: 'CH2_067',
  card: 'CH2_068',
  hangup: 'CH2_069',
  plan: ['CH2_070', 'CH2_071', 'CH2_072'],
  /** 骰子放進抽屜只用畫面交代（073、074 停播） */
  dice: ['CH2_075', 'CH2_076'],
  tieAsk: 'CH2_077',
  /** 選酒紅一律播 078A（定稿不再拿提奧多那句領帶當前提） */
  tie: { A: ['CH2_078A', 'CH2_079A', 'CH2_080A'], B: ['CH2_078B'], C: ['CH2_078C'] } as Record<'A' | 'B' | 'C', string[]>,
  /** 奧斯卡第一次叫「艾達」 */
  out: ['CH2_081', 'CH2_082', 'CH2_083'],
} as const

/** CH2_081 之前校準段會播的句子（回電決定另見 ambra33） */
export function calibBefore081(): string[] {
  const L = CALIB_LINES
  return [
    ...L.open, ...Object.values(L.ask), L.fiveB, ...L.five, L.unfold, ...L.check, L.wrongFirst, L.ci, L.forest, L.card, L.hangup,
    ...L.plan, ...L.dice, L.tieAsk, ...Object.values(L.tie).flat(),
  ]
}
