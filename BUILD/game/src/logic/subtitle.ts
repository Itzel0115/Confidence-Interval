// 字幕與通話紀錄的顯示規則（製作人 2026-12-15）：每句最後一個「。」不顯示，問號、驚嘆號、刪節號照留，
// 「。〕」顯示成「〕」。劇本檔不改，只在畫面上換；六章共用。
export function subtitleText(zh: string): string {
  if (zh.endsWith('。〕')) return zh.slice(0, -2) + '〕'
  if (zh.endsWith('。')) return zh.slice(0, -1)
  return zh
}
