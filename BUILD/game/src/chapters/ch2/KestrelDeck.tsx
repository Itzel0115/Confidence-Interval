// 紅隼簡報的排印（R2 共用元件）：簡報桌的封面與五頁、檔案桌的第五頁近讀、工作站左螢幕的第五頁都用這一份。
// 座標以 A85b 內頁原畫布縮到 405×540 為準；整層放在 .d-print（multiply）裡，圖與白底徽章都像印在紙上。
// 注意：外層不能同時有旋轉＋drop-shadow，否則 Chromium 不畫 multiply 的內容（3.0-E 踩過）。
import type { ReactNode } from 'react'
import { DESK_ART, src } from './DeskStage'
import { DECK_COVER, DECK_FEED, DECK_FOOT, DECK_P5, DECK_PAGES } from './deckText'
import './kestrel.css'

/** 程式畫的比例圓環（93% 幾乎滿，0.2% 幾乎空：圓頭筆觸讓極短的弧仍看得到一點） */
function Ring({ share, size, stroke }: { share: number; size: number; stroke: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const mid = size / 2
  return (
    <svg className="kd-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle className="track" cx={mid} cy={mid} r={r} strokeWidth={stroke} />
      <circle
        className="arc"
        cx={mid}
        cy={mid}
        r={r}
        strokeWidth={stroke}
        strokeDasharray={`${c * share} ${c}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${mid} ${mid})`}
      />
    </svg>
  )
}

function Foot({ n }: { n: number }) {
  return (
    <span className="kd-foot">
      {DECK_FOOT}
      <b>{n}</b>
    </span>
  )
}

/** 一頁的印刷內容（n = 1～5；0 是封面，封面字另由 DeckCoverInk 排在 A85a 上） */
export function DeckInk({ n, ids = 'desk' }: { n: number; ids?: 'desk' | 'k31' }) {
  if (!n) return null
  if (n === 5) {
    const [hit, miss] = DECK_P5.rates
    return (
      <span className="kd kd-p5" data-testid={ids === 'desk' ? 'desk-p5' : 'k31-p5-ink'} data-deck-page={5}>
        <span className="kd-title">{DECK_P5.title}</span>
        <span className="kd-rate big">
          <span className="kd-dial">
            <Ring share={hit.share} size={132} stroke={11} />
            <em>{hit.value}</em>
          </span>
          <span className="kd-label">{hit.label}</span>
        </span>
        <span className="kd-rate small">
          <span className="kd-dial">
            <Ring share={miss.share} size={80} stroke={8} />
            <em>{miss.value}</em>
          </span>
          <span className="kd-label">{miss.label}</span>
        </span>
        <span className="kd-claim" data-testid={ids === 'desk' ? 'desk-p5-claim' : 'k31-p5-claim'}>
          {DECK_P5.claim}
        </span>
        <span className="kd-seal">
          {DECK_P5.seal}
          <img src={src(DESK_ART.seal)} alt="" draggable={false} />
        </span>
        <Foot n={5} />
      </span>
    )
  }
  const p = DECK_PAGES[n - 1]
  return (
    <span className="kd" data-deck-page={n}>
      <span className="kd-art">
        <img src={src(DESK_ART[p.art])} alt="" draggable={false} />
        {n === 2 &&
          DECK_FEED.map((f) => (
            <span key={f.label} className="kd-feed" style={{ top: `${f.top * 100}%` }}>
              {f.label}
            </span>
          ))}
      </span>
      <span className="kd-title">{p.title}</span>
      <span className="kd-body">{p.body}</span>
      <Foot n={n} />
    </span>
  )
}

/** 封面 A85a 上的字 */
export function DeckCoverInk() {
  return (
    <>
      <span className="kd-cover" data-deck-page={0}>
        {DECK_COVER.brand}
        <small>{DECK_COVER.name}</small>
      </span>
      <span className="kd-cover-lines">
        {DECK_COVER.lines.map((l) => (
          <i key={l}>{l}</i>
        ))}
      </span>
    </>
  )
}

/** 拿近讀的一張內頁（紙＋印刷）；children 疊在印刷層外面（例如鉛筆字） */
export function DeckSheet({ n = 5, ids = 'desk', children }: { n?: number; ids?: 'desk' | 'k31'; children?: ReactNode }) {
  return (
    <>
      <img src={src(DESK_ART.sheet)} alt="" draggable={false} />
      <span className="d-print">
        <DeckInk n={n} ids={ids} />
      </span>
      {children}
    </>
  )
}
