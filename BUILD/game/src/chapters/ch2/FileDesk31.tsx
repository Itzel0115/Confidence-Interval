// CH2 3.1・SC2-09～11 的桌面（A84 第一人稱）：上方七張相背（米洛的核對照），左邊存根，右上擴音電話，中央展卷，左右兩疊。
// 翻卷的狀態全在 folders31（純模組）；這裡只負責畫與把玩家的動作連同「畫面當時的游標」交回去。
// 沒打開的檔案不排印臉與身分（DOM、替代文字、提示都沒有）；燈下的相背也不帶姓名。
// 美術：A94 展卷（開口文件夾）、A95 奧斯卡的人事照（套在 A93 相紙裡）、A96／A96b 旅客照（原圖不切檔，畫面上逐格裁）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useEngine } from '../../engine'
import { DeckSheet } from './KestrelDeck'
import { DESK_ART, DeskStage, src, toStage } from './DeskStage'
import type { Verb } from './DeskStage'
import type { Action31 } from './folders31'
import { faceCell31, faceSheet31, identity31 } from './k31'
import type { K31Round } from './k31'
import './k31.css'

export interface FolderView {
  phase: 'shut' | 'returned' | 'match' | 'answer' | 'open' | 'lamp' | 'report'
  auto: boolean
  leftToOpen: number
  filed: { id: number; ours: boolean }[]
  current: { id: number; ours: boolean; portrait: boolean } | null
  backs: number
  summary: { found: number; other: number; left: number; oscar: boolean; checked: number; marked: number; pending: number } | null
  copy: boolean
  canDelegate: boolean
}
export interface StubRow {
  week: number
  fpr: number
  marked: number
  checked: number
  blind: { found: number; redraws: number } | null
  summary: FolderView['summary']
}

const A = 'assets/ch2desk/'
/** 3.1 的美術（ASSET_MANIFEST A94～A96b；原檔位元組不改） */
export const ART31 = {
  folder: `${A}ch2_folder_open_A94.webp`,
  oscar: `${A}ch2_oscar_staff_photo_A95.webp`,
  faces: `${A}ch2_traveller_faces_A96.webp`,
  faces2: `${A}ch2_traveller_faces_A96b.webp`,
} as const
let preloaded31 = false
function preload31() {
  if (preloaded31) return
  preloaded31 = true
  Object.values(ART31).forEach((p) => {
    const im = new Image()
    im.decoding = 'async'
    im.src = src(p)
  })
}

/** 一格旅客照：方格等高放進框裡，左右置中裁 */
function Face({ cell, w, h }: { cell: number; w: number; h: number }) {
  const f = faceSheet31(cell)
  return (
    <span className="f-face-crop" style={{ width: w, height: h }}>
      <img src={src(f.sheet === 'A96b' ? ART31.faces2 : ART31.faces)} alt="" draggable={false} style={{ width: f.cols * h, height: f.rows * h, left: -f.col * h - (h - w) / 2, top: -f.row * h }} />
    </span>
  )
}

/** 近讀：拿到眼前看的東西（打開時暫停自動字幕） */
export type Near = null | 'p5' | 'ours' | 'others' | 'stub'

const SLOT_X = (i: number) => 230 + i * 83.3
/** 檔案左頁照片旁的空位中心（舞台座標；f-center 370,195 ＋ f-left 22,34 ＋ 空位 124,4 ＋ 半個 116×154） */
const SLOT_AT = { x: 370 + 22 + 124 + 58, y: 195 + 34 + 4 + 77 }
/** 對照照片背面：七格，取走的格子留迴紋針 */
function PhotoRow({ taken, onLook, lookable, pulling }: { taken: number; onLook?: () => void; lookable: boolean; pulling: boolean }) {
  return (
    <button className={`f-row ${lookable ? 'hot' : ''}`} aria-label={lookable ? '看燈下：還沒對到的核對照' : '燈下的核對照（背面朝上）'} disabled={!lookable} onClick={onLook} data-testid="folder-lamp">
      {Array.from({ length: 7 }, (_, i) => {
        const gone = i < taken || (pulling && i === taken)
        return (
          <span key={i} className="f-slot" style={{ left: SLOT_X(i) - 230, rotate: `${[-3, 2, -1, 3, -2, 1, -3][i]}deg` }} data-testid={gone ? 'lamp-clip' : 'lamp-back'}>
            <AnimatePresence>
              {!gone && (
                <motion.img
                  key="back"
                  className="f-back"
                  src={src(DESK_ART.photo)}
                  alt=""
                  draggable={false}
                  initial={false}
                  exit={{ y: pulling ? 90 : -30, opacity: 0, transition: { duration: 0.45 } }}
                />
              )}
            </AnimatePresence>
            <i className="f-clip" aria-hidden />
          </span>
        )
      })}
    </button>
  )
}

function Receipts({ id, week }: { id: number; week: number }) {
  const who = identity31(week, id)
  const n = (id * 37) % 90
  const cell = faceCell31(week, id)
  return (
    <span className={`f-receipts ${cell === null ? '' : 'with-face'}`} aria-hidden>
      {cell !== null && (
        <span className="f-face" data-testid="folder-face" data-cell={cell}>
          <Face cell={cell} w={104} h={130} />
          <i className="f-clip" />
        </span>
      )}
      <span className="f-receipt" style={{ rotate: '-4deg' }}>
        <b>港區飯店</b>
        <small>住宿 一晚　{(180 + n).toFixed(0)}.00</small>
        <small>早餐　　　 14.50</small>
      </span>
      <span className="f-receipt" style={cell === null ? { rotate: '3deg', top: 92, left: 34 } : { rotate: '3deg' }}>
        <b>計程車</b>
        <small>機場 → 港區　{(22 + (n % 9)).toFixed(0)}.00</small>
      </span>
      <span className="f-letter">{who.job}</span>
    </span>
  )
}

/** 奧斯卡的人事照：A95 照原比例套在 A93 相紙裡（只在第十三份；電話頭像仍是現在的他） */
function OldPhoto() {
  return (
    <span className="f-old" data-testid="folder-old-photo">
      <img src={src(DESK_ART.photo)} alt="" draggable={false} />
      <img className="f-old-face" src={src(ART31.oscar)} alt="" draggable={false} />
      <span>安布拉大飯店　人事室</span>
    </span>
  )
}

/** 打開的那一份（左頁：照片或收據；右頁：排印的檔案） */
function Spread({ id, week, ours, portrait, stamp, matchRef, slot }: { id: number; week: number; ours: boolean; portrait: boolean; stamp: boolean; matchRef?: ReactNode; slot?: ReactNode }) {
  const who = portrait ? { job: '安布拉大飯店　前禮賓主任', trip: '十四年，週末不休' } : identity31(week, id)
  return (
    <div className="f-spread" data-testid="folder-open" data-id={id}>
      <img className="f-folder" src={src(ART31.folder)} alt="" draggable={false} />
      <img className="f-page r" src={src(DESK_ART.sheet)} alt="" draggable={false} />
      <div className={`f-left ${slot ? 'matching' : ''}`} data-testid="folder-photo">
        {portrait ? <OldPhoto /> : <Receipts id={id} week={week} />}
        {slot}
        {matchRef}
      </div>
      <div className="f-right">
        <span className="f-no">
          旅客編號<b>{String(id).padStart(4, '0')}</b>
        </span>
        <span className="f-line">
          <em>職業</em>
          {who.job}
        </span>
        {who.trip && (
          <span className="f-line">
            <em>往來</em>
            {who.trip}
          </span>
        )}
        <span className="f-line">
          <em>第 {week} 週</em>入境紀錄、飯店與付款
        </span>
        {stamp && (
          <motion.span className={`f-stamp ${ours ? 'ours' : ''}`} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.22 }} data-testid="folder-stamp">
            {ours ? '己方' : '一般旅客'}
          </motion.span>
        )}
      </div>
    </div>
  )
}

function ClosedFolder({ n, total, pushed }: { n: number; total: number; pushed: boolean }) {
  return (
    <motion.span className="f-closed" initial={pushed ? { x: 220, rotate: 8, opacity: 0.6 } : false} animate={{ x: 0, rotate: -2, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 21 }}>
      <img src={src(DESK_ART.sheet)} alt="" draggable={false} />
      <span>
        旅客檔案<small>
          第 {n} 份　／　{total}
        </small>
      </span>
    </motion.span>
  )
}

function Pile({ side, count, onOpen, active, riffle = false, quiet = false }: { side: 'ours' | 'others'; count: number; onOpen?: () => void; active: boolean; riffle?: boolean; quiet?: boolean }) {
  return (
    <button className={`f-pile ${side} ${riffle ? 'riffle' : ''}`} disabled={!onOpen || !count} onClick={onOpen} aria-label={side === 'ours' ? `己方那疊，${count} 份` : `一般旅客那疊，${count} 份`} data-testid={`pile-${side}`} data-count={count}>
      {Array.from({ length: Math.min(count, 6) }, (_, i) => (
        <img key={i} src={src(DESK_ART.sheet)} alt="" draggable={false} style={{ translate: `${i * 2}px ${-i * 3}px`, rotate: `${(side === 'ours' ? -5 : 4) + ((i * 3) % 5) - 2}deg` }} />
      ))}
      {/* 選項出現時數字標籤先收掉（免得從選項底下透出來），選完再回來 */}
      {count > 0 && !quiet && (
        <span className={active ? 'hot' : ''}>
          {side === 'ours' ? '己方' : '一般旅客'}　{count}
        </span>
      )}
    </button>
  )
}

const pct = (f: number) => (f === 0.002 ? '0.2%' : `${f * 100}%`)

/** 左邊的核對存根：當輪在上，歷次縮在下面；紙尾是沒查到的那一段 */
function Stub({ row, past, tail, onTail }: { row: StubRow; past: StubRow[]; tail: number; onTail?: () => void }) {
  const s = row.summary
  const cell = (v: number | string | null) => (v === null ? <i>—</i> : v)
  return (
    <div className="f-stub" data-testid="folder-stub">
      <h4>
        核對存根<small>
          第 {row.week} 週・{pct(row.fpr)}
        </small>
      </h4>
      {row.blind && (
        <p className="f-blind" data-testid="stub-blind">
          盲查　查 14　中 {row.blind.found}
          {row.blind.redraws ? <small>（另抽 {row.blind.redraws} 次，旁證）</small> : null}
        </p>
      )}
      <dl>
        <dt>標記</dt>
        <dd data-testid="stub-marked">{row.marked}</dd>
        <dt>查核</dt>
        <dd>{row.checked}</dd>
        <dt>其中一般旅客</dt>
        <dd data-testid="stub-other">{cell(s ? s.other : null)}</dd>
        <dt>已找到己方</dt>
        <dd data-testid="stub-found">{s ? `${s.found}／7` : <i>—／7</i>}</dd>
        <dt>未查</dt>
        <dd data-testid="stub-pending">{cell(s ? s.pending : null)}</dd>
      </dl>
      {tail > 0 && (
        <button className={`f-tail ${onTail ? 'hot' : ''}`} disabled={!onTail} onClick={onTail} data-testid="stub-tail">
          {Array.from({ length: Math.min(tail, 6) }, (_, i) => (
            <span key={i} />
          ))}
          <em>以下 {tail} 行　未查</em>
        </button>
      )}
      {past.length > 0 && (
        <ol className="f-past" data-testid="stub-past">
          {past.map((p, i) => (
            <li key={i}>
              第 {p.week} 週・{pct(p.fpr)}　標 {p.marked}　查 {p.checked}　中 {p.summary ? p.summary.found : '—'}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export interface Folders31Props {
  round: K31Round
  view: FolderView
  files: number[]
  stub: StubRow
  past: StubRow[]
  /** 正在說話或演出中：不接受翻卷動作 */
  locked: boolean
  /** 本輪的推演是不是示範週首輪（第一份要玩家親手翻） */
  hint: string | null
  near: Near
  setNear: (n: Near) => void
  onAct: (a: Action31, cursor: number) => void
  /** 紙尾：只有在可以問的時候給 */
  onTail?: () => void
  /** 收尾：可以翻回第五頁、處長取走那疊 */
  ending: null | 'p5' | 'sail' | 'gone' | 'back'
  /** 處長翻那一疊（K111 前）或翻簡報（K142 前）：R2 拿掉手，改成紙自己掀一角再落下 */
  riffle?: null | 'pile' | 'brief'
  onWaitBack?: () => void
  extraGuide?: ReactNode
}

export function FileDesk31(props: Folders31Props) {
  const { round, view, files, stub, past, locked, near, setNear, onAct, onTail, ending, riffle = null, onWaitBack } = props
  const eng = useEngine()
  const stageRef = useRef<HTMLDivElement>(null)
  const photoRef = useRef<HTMLDivElement>(null)
  const cursor = files.length - view.leftToOpen - (view.current ? 1 : 0)
  const act = (a: Action31) => onAct(a, cursor)
  const [sel, setSel] = useState<null | 'ref' | 'file'>(null)
  const opened = view.phase === 'open' || view.phase === 'match' || view.phase === 'answer'
  const taken = 7 - view.backs
  // 近讀時暫停自動字幕
  useEffect(() => {
    eng.holdAuto(!!near)
    return () => eng.holdAuto(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near])
  useEffect(() => setSel(null), [view.phase, cursor])
  useEffect(preload31, [])

  // 空白鍵：沒人說話時做這一步最自然的事（合著推回來的那一份不替玩家打開）
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const en = eng
      if (e.key === 'Escape' && near) {
        setNear(null)
        return
      }
      if (!(e.key === ' ' || e.code === 'Space') || e.repeat || en.speaking || en.awaiting || en.choice || locked || near) return
      const el = e.target as HTMLElement | null
      if (el?.tagName === 'BUTTON') return
      if (view.phase === 'shut' && !view.auto) {
        e.preventDefault()
        act('reveal')
      } else if (view.phase === 'open') {
        e.preventDefault()
        act('file')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  const pair = () => {
    if (view.phase !== 'match' || locked) return
    act('pair')
  }
  const pick = (who: 'ref' | 'file') => {
    if (view.phase !== 'match' || locked) return
    if (sel && sel !== who) pair()
    else setSel(who)
  }

  const blurThen = (fn: () => void) => (e: React.MouseEvent) => {
    ;(e.currentTarget as HTMLElement).blur()
    e.stopPropagation()
    fn()
  }
  const lookable = view.phase === 'lamp' && !locked
  const pilesOpen = (view.phase === 'lamp' || view.phase === 'report') && !locked
  const ours = view.filed.filter((f) => f.ours)
  const others = view.filed.filter((f) => !f.ours)
  const pulling = view.phase === 'match'
  const milo = view.auto || view.phase === 'returned' || view.phase === 'match'

  // 停住等玩家時，動詞貼在要動的那件東西旁邊（不做工具列）
  const idle = !locked && !eng.choice
  // 收尾的兩個停點不看翻卷鎖（那時檔案桌已經收工），只看有沒有人在說話或在選
  const endIdle = !eng.choice && !eng.speaking && !near
  const verb: Verb | null =
    ending === 'p5' && endIdle
      ? { text: '翻到第五頁', x: 1080, y: 432, onClick: () => setNear('p5'), testid: 'verb-p5' }
      : ending === 'back' && onWaitBack && endIdle
        ? { text: '等他回來', x: 860, y: 236, onClick: onWaitBack, testid: 'wait-back' }
        : !idle || ending
          ? null
          : (view.phase === 'shut' && !view.auto) || view.phase === 'returned'
          ? { text: view.phase === 'returned' ? '打開' : '翻開', x: 786, y: 366, onClick: () => act('reveal'), testid: 'folder-reveal' }
          : view.phase === 'open'
            ? { text: '歸檔', x: 916, y: 200, onClick: () => act('file'), testid: 'folder-file' }
            : view.phase === 'match'
              ? null // 提示貼在手上那張核對照旁邊，跟著照片走（見 f-ref-hint）
              : lookable
                ? { text: '看燈下', x: 470, y: 128, onClick: () => act('look'), testid: 'folder-look' }
                : null

  return (
    <DeskStage bg={DESK_ART.desk} verb={verb} stageRef={stageRef} testid="folders-desk">
      <img className="ch2d-bg" src={src(DESK_ART.desk)} alt="2304 室簡報桌" draggable={false} />
      <div className="ch2d-actors f-desk" data-phase={view.phase} data-auto={view.auto} data-ending={ending ?? ''}>
        <PhotoRow taken={taken} lookable={lookable} onLook={() => act('look')} pulling={pulling} />
        <button className="d-phone" aria-label="擴音中・奧斯卡" aria-pressed title="奧斯卡 · 擴音中" tabIndex={-1} data-testid="desk-phone">
          <img src={src(DESK_ART.phone)} alt="" draggable={false} />
          <i />
        </button>
        <button className={`f-brief ${ending === 'p5' ? 'hot' : ''} ${riffle === 'brief' ? 'riffle' : ''}`} onClick={blurThen(() => setNear('p5'))} aria-label="紅隼簡報：翻到第五頁" data-testid="folder-brief">
          <img src={src(DESK_ART.cover)} alt="" draggable={false} />
          <span>
            KESTREL<small>紅隼</small>
          </span>
        </button>
        <Stub row={stub} past={past} tail={stub.summary ? stub.summary.pending : Math.max(0, stub.marked - stub.checked)} onTail={onTail} />
        <Pile side="ours" count={ending === 'gone' || ending === 'back' ? 0 : ours.length} active={pilesOpen} onOpen={pilesOpen ? () => setNear('ours') : undefined} riffle={riffle === 'pile'} quiet={!!eng.choice} />
        <Pile side="others" count={others.length} active={pilesOpen} onOpen={pilesOpen ? () => setNear('others') : undefined} quiet={!!eng.choice} />
        {/* 中央展卷 */}
        <div className="f-center">
          {view.leftToOpen > 0 && !opened && view.phase !== 'returned' && (
            <span className="f-stack" aria-hidden>
              {Array.from({ length: Math.min(view.leftToOpen, 5) }, (_, i) => (
                <img key={i} src={src(DESK_ART.sheet)} alt="" draggable={false} style={{ translate: `${i * 2}px ${i * -2.5}px` }} />
              ))}
            </span>
          )}
          {(view.phase === 'shut' || view.phase === 'returned') && view.leftToOpen > 0 && (
            <button className="f-top" disabled={locked || view.auto} onClick={blurThen(() => act('reveal'))} aria-label="翻開這一份" data-testid="folder-closed">
              <ClosedFolder key={cursor} n={cursor + 1} total={files.length} pushed={view.phase === 'returned'} />
            </button>
          )}
          {opened && view.current && (
            <motion.div key={view.current.id} className="f-open" initial={{ rotateY: -24, opacity: 0.4 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.42, ease: [0.22, 0.7, 0.3, 1] }}>
              {/* 對照時：點檔案上的照片或旁邊的空位就算對照完成（不一定要拖） */}
              <div ref={photoRef} className={`f-photo-hit ${sel === 'file' ? 'sel' : ''}`} onClick={() => (view.phase === 'match' ? pair() : pick('file'))} />
              <Spread
                id={view.current.id}
                week={round.week}
                ours={view.current.ours}
                portrait={view.current.portrait}
                stamp={view.phase === 'open'}
                slot={
                  view.phase === 'match' ? (
                    <button className="f-slot-empty" onClick={blurThen(pair)} aria-label="檔案照片旁的空位：把核對照放在這裡對照" data-testid="folder-slot">
                      <i />
                      <i />
                      <i />
                      <i />
                    </button>
                  ) : null
                }
                matchRef={
                  view.phase === 'match' ? (
                    <motion.button
                      className={`f-ref ${sel === 'ref' ? 'sel' : ''}`}
                      drag
                      dragSnapToOrigin
                      dragMomentum={false}
                      onDragEnd={(e) => {
                        const pe = e as PointerEvent
                        const p = toStage(stageRef.current, pe.clientX, pe.clientY)
                        // 放在左頁任何地方，或離空位 170 以內，都吸過去
                        if ((p.x >= 370 && p.x <= 640 && p.y >= 195 && p.y <= 555) || Math.hypot(p.x - SLOT_AT.x, p.y - SLOT_AT.y) < 170) pair()
                      }}
                      onClick={() => pick('ref')}
                      initial={{ x: 300, y: -200, rotate: 12, opacity: 0 }}
                      animate={{ x: 0, y: 0, rotate: 6, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 150, damping: 20 }}
                      aria-label="米洛從燈下抽出的核對照：拖到檔案上，或先點它再點檔案"
                      data-testid="folder-ref"
                    >
                      {faceCell31(round.week, view.current.id) !== null ? (
                        <span className="f-face">
                          <Face cell={faceCell31(round.week, view.current.id)!} w={92} h={115} />
                        </span>
                      ) : (
                        <img src={src(DESK_ART.photo)} alt="" draggable={false} />
                      )}
                      <span>核對照</span>
                      {idle && (
                        <span className="ch2d-verb f-ref-hint" data-testid="verb-match">
                          拖過去對照
                        </span>
                      )}
                    </motion.button>
                  ) : null
                }
              />
            </motion.div>
          )}
          {(view.phase === 'lamp' || view.phase === 'report') && files.length === 0 && (
            <span className="f-empty" data-testid="folder-empty">
              這一週，沒有一份檔案。
            </span>
          )}
        </div>
        {view.canDelegate && !locked && !eng.choice && (
          <button className="ch2d-verb f-delegate" onClick={blurThen(() => act('delegate'))} data-testid="folder-delegate">
            剩下的交給米洛
          </button>
        )}
        <img className={`hand f-ada ${opened ? 'on' : ''}`} src={src(DESK_ART.ada)} alt="" draggable={false} />
        <img className={`hand f-milo ${milo ? 'on' : ''}`} src={src(DESK_ART.milo)} alt="" draggable={false} />
      </div>
      {/* 近讀：簡報第五頁、兩疊 */}
      <AnimatePresence>
        {near && (
          <motion.div className="f-near" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setNear(null)} data-testid={`near-${near}`}>
            {near === 'p5' ? (
              <div className="f-p5" onClick={(e) => e.stopPropagation()}>
                <DeckSheet ids="k31" />
              </div>
            ) : near === 'stub' ? null : (
              <ol className="f-list" onClick={(e) => e.stopPropagation()}>
                <h4>{near === 'ours' ? '己方那疊' : '一般旅客那疊'}</h4>
                {(near === 'ours' ? ours : others).map((f) => {
                  const who = f.id === view.current?.id ? null : identity31(round.week, f.id)
                  return (
                    <li key={f.id}>
                      <b>{String(f.id).padStart(4, '0')}</b>
                      {who ? who.job : ''}
                    </li>
                  )
                })}
              </ol>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </DeskStage>
  )
}
