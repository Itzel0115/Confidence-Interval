// 米洛邊聽電話邊抄的接送單（R2 第 7 節，參考圖 B 的排法；底紙沿用 A87）。
// 沒有格線、沒有欄位標籤：飯店名、日期、時間、圈起來的路線、「房號　—」各自一塊，位置不齊。
// 簡報桌的抄件、情報牆的小張與放大、3.2 牆前的原單與手上那張、回電時的接送單都用這一份。
// 字的大小跟著紙寬走（cqw），所以同一個排法放在 132 寬的牆上小張和 324 寬的桌上抄件都一樣。
import type { ReactNode } from 'react'
import { NOTES } from './desk'
import type { NoteField } from './desk'
import './slip.css'

/** 可點的一塊：BriefDesk 用它把欄位換成按鈕（data-field、testid、點了之後的反應照舊） */
export type SlipField = (f: NoteField, content: ReactNode, cls: string) => ReactNode

/** 抄件上的字（放在任何 3:4 的抄件容器裡，容器要有定位） */
export function SlipInk({ i, field, lit = [], children }: { i: number; field?: SlipField; lit?: NoteField[]; children?: ReactNode }) {
  const n = NOTES[i]
  const piece = (f: NoteField, content: ReactNode, cls: string) => {
    const c = `${cls} ${lit.includes(f) ? 'lit' : ''}`
    return field ? field(f, content, c) : (
      <span key={f} className={c} data-f={f}>
        {content}
      </span>
    )
  }
  return (
    <span className="sl" data-testid={`slip-${i}`}>
      <span className="sl-hotel">{n.hotel}</span>
      {piece('date', n.date, 'sl-w sl-date')}
      {piece('time', n.time, 'sl-w sl-time')}
      <span className="sl-route">
        {piece('port', n.port, 'sl-w sl-port')}
        <span className="sl-arrow">→</span>
        {piece('dest', n.dest, 'sl-w sl-dest')}
      </span>
      {piece('room', `房號　${n.room}`, 'sl-w sl-room')}
      {children}
    </span>
  )
}

/** 另一支筆、另一個時間寫上去的鉛筆字。at：top 右上角、foot 紙的下緣、q 大問號 */
export function SlipPencil({ lines, at, testid }: { lines: readonly string[] | string; at: 'top' | 'foot' | 'q'; testid?: string }) {
  const ls = typeof lines === 'string' ? lines.split('　') : lines
  return (
    <span className={`sl-pencil ${at}`} data-testid={testid}>
      {ls.map((t) => (
        <i key={t}>{t}</i>
      ))}
    </span>
  )
}
