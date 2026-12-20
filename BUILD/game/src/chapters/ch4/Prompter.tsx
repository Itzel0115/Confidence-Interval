// CH4 右欄：雙對手狀態條（零冰冷數字）、三排詞塊提詞器（主張／數字／保留語＋硬・穩・軟刻度）、微即時窗口倒數。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { WEIGHT_ZH, faceOf, hedgeWeight, postureOf } from './core'
import type { Win } from './core'
import { Ch4Portrait, PORTRAIT_META } from './Plates'
import type { Ch4PortraitId } from './Plates'

// ----------------------------------------------------------------- 詞塊內容（V2 SP4A 各窗；份量由 core.CHIP_RULES 判定）
export interface WinText {
  title: string
  waiting: '薩賓娜' | '夫人' | '少校'
  A: [string, string, string]
  N: [string, string, string]
  H: [string, string, string]
}
export const WIN_TEXT: Record<Win | 'B0', WinText> = {
  B0: {
    title: '海爾讀過博士的論文',
    waiting: '薩賓娜',
    A: ['謝謝妳讀到最後', '有些船我們沒等到它出事', '我不太記得了'],
    N: ['14% 的船到觀察結束都還沒出過險', '那是很多年的理賠紀錄', '（不加數字）'],
    H: ['審稿人比我更討厭它', '（不加）', '我可能記錯'],
  },
  B1: {
    title: 'S1 效能宣稱：零誤報',
    waiting: '夫人',
    A: ['零誤報不等於沒有誤報', '敏感度很漂亮', '樣本太小，全部不算'],
    N: ['300 個裡 0 個，上限大約 1%', '0.93 是 300 個抓到 279 個', '誤報率 0.2%'],
    H: ['以 300 個樣本來說', '（不加）', '不過我也不敢說'],
  },
  B4: {
    title: '這張表告訴夫人什麼',
    waiting: '薩賓娜',
    A: ['它說紅隼排得很準，沒說門檻要付什麼代價', '它沒說被點名的人有幾成真的是情報員', '它什麼都沒告訴她'],
    N: ['兩個門檻，300 個一般旅客都沒被誤報', '從 0.5 換到 0.8，多放走 8 個情報員', '被點名的全是情報員'],
    H: ['就像少校一開始問的事前機率', '在這 600 個人身上', '不過這些都很難說'],
  },
  B5W: {
    title: '夫人該在乎排得準，還是分數準',
    waiting: '薩賓娜',
    A: ['夫人要分數準，她要拿機率去算保費', '排得準就夠了', '問她中間為什麼是空的'],
    N: ['到了 200 個裡只有 1 個情報員的地方，0.97 分只剩 14%', '0.2 到 0.6 之間，一個人都沒有', 'Brier 0.035 很好'],
    H: ['前提是這張圖是在一半一半的人身上畫的', '我只是好奇', '（不加）'],
  },
  B6: {
    title: '門檻設 0.5 還是 0.8',
    waiting: '夫人',
    A: ['夫人的協會用 0.5', '用 0.8，比較保守', '這張表看不出來'],
    N: ['0.5 一年多抓到 1.35 個，少賠 162 萬', '就算 0.5 的誤報率高到 1%，還是比較便宜', '被點名的全是情報員，所以兩個都好'],
    H: ['我可以保證', '前提是她的客戶跟那 300 個一般旅客差不多', '不過這要看很多因素'],
  },
  B7: {
    title: '外部驗證最下面那行小字',
    waiting: '薩賓娜',
    A: ['這不是外部驗證', '0.968 很漂亮', '給我看表格'],
    N: ['五折交叉驗證', 'n = 600，就是前面那 600 個人', '0.968 比 0.973 低'],
    H: ['除非我看錯註腳', '恕我直言', '不過我可能太挑剔了'],
  },
  B10: {
    title: '夫人的問題',
    waiting: '薩賓娜',
    A: ['誤報率是在一般旅客身上量的，她的船東不是一般旅客', '紅隼很好，問題只在門檻', '紅隼在她的客戶身上不能用'],
    N: ['那 300 個人全是一般商務旅客', '零誤報的上限大約是 1%', '0.968'],
    H: ['換一群人，數字就要重新驗', '在她的客戶身上，沒有人量過', '（不加）'],
  },
}
const B0_WEIGHTS = [1, 0, 2]

// ----------------------------------------------------------------- 對手狀態條
function Bar({ v }: { v: number }) {
  return (
    <div className="relative mt-1 h-[3px] bg-[#1E2A33]">
      <motion.div className="absolute inset-y-0 left-0" style={{ background: 'linear-gradient(90deg, #3E5260, #8A7563 55%, #9B4A45)' }} initial={false} animate={{ width: `${Math.max(3, (v / 95) * 100)}%` }} transition={{ duration: 0.6 }} />
      <div className="absolute -top-[3px] h-[9px] w-px bg-[#D6CEBE]/30" style={{ left: `${(40 / 95) * 100}%` }} />
      <div className="absolute -top-[3px] h-[9px] w-px bg-[#D6CEBE]/30" style={{ left: `${(70 / 95) * 100}%` }} />
    </div>
  )
}
const ROOM_IDS: Ch4PortraitId[] = ['vanderbilt', 'dask', 'pell', 'sabine']

export function OpponentBars({
  S,
  D,
  E,
  speaking,
  compact = false,
}: {
  S: number
  D: number
  E: number
  speaking?: 'SABINE' | 'DASK' | null
  compact?: boolean
}) {
  const [inspect, setInspect] = useState<Ch4PortraitId | null>(null)
  return (
    <div className="relative flex shrink-0 flex-col gap-1.5">
      <div className={compact ? 'grid shrink-0 grid-cols-2 gap-1.5' : 'flex shrink-0 flex-col gap-1.5'} data-testid="ch4-opponents">
        {(
          [
            ['sabine', '薩賓娜', S, postureOf(E), speaking === 'SABINE'],
            ['dask', '達斯克少校', D, null, speaking === 'DASK'],
          ] as const
        ).map(([id, name, v, posture, hi]) => (
          <div
            key={id}
            className={`flex items-center gap-2 bg-[#111820]/85 ${compact ? 'px-2 py-1 2xl:py-1.5' : 'px-2 py-1.5'}`}
            style={hi ? { boxShadow: 'inset 0 0 0 1px rgba(181,158,120,0.5)' } : undefined}
            data-opponent={id}
            data-face={faceOf(v)}
          >
            <button
              type="button"
              title={`查看${name}檔案`}
              onClick={() => {
                audio.uiTick()
                setInspect((cur) => (cur === id ? null : id))
              }}
              className="shrink-0 cursor-pointer border border-[#B59E78]/35 transition-colors hover:border-[#B59E78]"
              data-testid={`ch4-opponent-avatar-${id}`}
            >
              <Ch4Portrait id={id} className={compact ? 'h-7 w-7 2xl:h-10 2xl:w-10' : 'h-10 w-10'} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-1">
                <span className={`truncate font-serif-tc ${compact ? 'text-[12px] tracking-[0.08em] 2xl:text-[13.5px]' : 'text-[12px] tracking-[0.16em]'} text-[#DCD4C4]`}>{compact && id === 'dask' ? '達斯克' : name}</span>
                <span className={`shrink-0 font-serif-tc ${compact ? 'text-[11.5px] 2xl:text-[13px]' : 'text-[12px]'} text-[#B59E78]`}>{faceOf(v)}</span>
              </div>
              <Bar v={v} />
              {posture && !compact && <div className="mt-0.5 font-serif-tc text-[10.5px] text-[#7F8D96]">{posture}</div>}
            </div>
          </div>
        ))}
      </div>
      {/* 工作站回查人物迷你身分卡 */}
      <AnimatePresence>
        {inspect && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 top-full z-30 mt-1.5 w-[272px] border border-[#B59E78]/55 bg-[#0A1016]/95 p-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.78)]"
            data-testid="ch4-mini-dossier"
            data-dossier={inspect}
          >
            <div className="mb-2 flex items-center justify-between gap-1 border-b border-[#B59E78]/20 pb-1.5">
              <div className="flex gap-1">
                {ROOM_IDS.map((rid) => {
                  const m = PORTRAIT_META(rid)
                  const on = rid === inspect
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => {
                        audio.uiTick()
                        setInspect(rid)
                      }}
                      className="border px-1.5 py-px font-serif-tc text-[10.5px] transition-colors"
                      style={{
                        background: on ? '#1F2C38' : '#121B23',
                        borderColor: on ? '#B59E78' : 'rgba(181,158,120,0.22)',
                        color: on ? '#DCD4C4' : '#7F8D96',
                      }}
                    >
                      {m.short.slice(0, 3)}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => setInspect(null)}
                className="px-1 font-mono text-[11px] text-[#7F8D96] hover:text-[#DCD4C4]"
                aria-label="關閉人物卡"
              >
                ×
              </button>
            </div>
            {(() => {
              const m = PORTRAIT_META(inspect)
              return (
                <div className="flex gap-2.5">
                  <Ch4Portrait id={inspect} className="h-[74px] w-[62px] shrink-0 border border-[#B59E78]/40" />
                  <div className="min-w-0 flex-1">
                    <span
                      className="mb-0.5 inline-block border bg-[#0E151C] px-1.5 py-px font-serif-tc text-[10px]"
                      style={{ color: m.tagCol, borderColor: m.tagCol }}
                    >
                      {m.tag}
                    </span>
                    <div className="font-serif-tc text-[14px] text-[#DCD4C4]">{m.name}</div>
                    <div className="font-serif-tc text-[10.5px] text-[#7F8D96]">{m.role}</div>
                    <div className="mt-1 border-t border-[#B59E78]/20 pt-1 font-serif-tc text-[11px] leading-[1.45] text-[#C8C0B2]">{m.memo}</div>
                  </div>
                </div>
              )
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ----------------------------------------------------------------- 倒數條
export function Countdown({ deadline }: { deadline: { at: number; total: number } }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(0, deadline.at - now)
  return (
    <div className="flex items-center gap-2" data-testid="ch4-countdown">
      <div className="h-[4px] flex-1 bg-[#1E2A33]">
        <div className="h-full bg-[#C8A679]" style={{ width: `${(left / deadline.total) * 100}%`, transition: 'width 100ms linear' }} />
      </div>
      <span className="font-mono text-[11px] tabular text-[#8E9BA3]">{Math.ceil(left / 1000)}</span>
    </div>
  )
}

// ----------------------------------------------------------------- 微即時窗口
export interface MicroReq {
  prompt: string
  options: { id: string; label: string; sub?: string }[]
  deadline: { at: number; total: number } | null
}
export function MicroPanel({ req, onPick }: { req: MicroReq; onPick: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2 2xl:gap-2.5" data-testid="ch4-micro">
      <div className="font-serif-tc text-[14px] font-medium leading-snug text-[#ECE5D8] 2xl:text-[16px]">{req.prompt}</div>
      {req.deadline && <Countdown deadline={req.deadline} />}
      {req.options.map((o) => (
        <button
          key={o.id}
          className="choice choice-accent !py-2 !text-[13.5px] leading-snug 2xl:!py-2.5 2xl:!text-[15px]"
          onClick={() => {
            audio.uiTick()
            onPick(o.id)
          }}
          data-micro={o.id}
        >
          <div>{o.label}</div>
          {o.sub && <div className="mt-0.5 text-[12px] text-[#9EB0BA] 2xl:text-[13px]">{o.sub}</div>}
        </button>
      ))}
    </motion.div>
  )
}

// ----------------------------------------------------------------- 三排詞塊提詞器
export interface ComposeReq {
  win: Win | 'B0'
  deadline: { at: number; total: number } | null
  stallLeft: number
  tableOpen: boolean
  canAskTable: boolean
  /** B6：可加問七個特徵 */
  extraAsk?: string
}
export type ComposeOut = { kind: 'send'; a: number; n: number; h: number } | { kind: 'stall' } | { kind: 'table' } | { kind: 'extra' }
const ROW_ZH = { A: '主張', N: '數字', H: '保留語' } as const
export function ChipComposer({ req, onOut, extraUsed }: { req: ComposeReq; onOut: (o: ComposeOut) => void; extraUsed?: boolean }) {
  const t = WIN_TEXT[req.win]
  const [pick, setPick] = useState<{ A: number | null; N: number | null; H: number | null }>({ A: null, N: null, H: null })
  useEffect(() => setPick({ A: null, N: null, H: null }), [req.win])
  const w = pick.H === null ? null : req.win === 'B0' ? B0_WEIGHTS[pick.H - 1] : hedgeWeight(req.win, pick.H)
  const ready = pick.A !== null && pick.N !== null && pick.H !== null
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1 2xl:gap-2.5" data-testid="ch4-composer" data-win={req.win}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate font-serif-tc text-[13px] font-medium text-[#ECE5D8] 2xl:text-[15.5px]">{t.title}</span>
        <span className="shrink-0 border border-[#B59E78]/40 bg-[#121B23] px-1.5 py-px font-serif-tc text-[11px] text-[#C8B18A] 2xl:px-2 2xl:py-0.5 2xl:text-[13px]" data-testid="ch4-waiting">
          在等：{t.waiting}
        </span>
      </div>
      {req.deadline && <Countdown deadline={req.deadline} />}
      {(['A', 'N', 'H'] as const).map((row) => (
        <div key={row} className="flex flex-col gap-[3px] 2xl:gap-1.5">
          <span className="font-serif-tc text-[11px] font-medium leading-none tracking-[0.22em] text-[#B59E78] 2xl:text-[13px]">{ROW_ZH[row]}</span>
          {t[row].map((txt, i) => {
            const on = pick[row] === i + 1
            return (
              <button
                key={i}
                type="button"
                className="w-full border px-2.5 py-[2.5px] text-left font-serif-tc text-[13px] leading-[1.28] transition-all hover:border-[#B59E78]/65 hover:bg-[#19242E] hover:text-[#F4EFE4] 2xl:px-3.5 2xl:py-[8px] 2xl:text-[15px] 2xl:leading-[1.4]"
                style={{
                  background: on ? '#22313F' : '#121B23',
                  borderColor: on ? '#C8B18A' : 'rgba(181,158,120,0.28)',
                  color: on ? '#F4EFE4' : '#D6D0C4',
                  boxShadow: on ? 'inset 3px 0 0 #C8B18A' : undefined,
                }}
                onClick={() => {
                  audio.uiTick()
                  setPick((p) => ({ ...p, [row]: i + 1 }))
                }}
                data-chip={`${row}${i + 1}`}
              >
                <span className="line-clamp-2">{txt}</span>
              </button>
            )
          })}
        </div>
      ))}
      <div className="flex items-center justify-center gap-3 py-0 font-serif-tc text-[12px] leading-tight 2xl:py-1 2xl:text-[14px]" data-testid="ch4-tone">
        {WEIGHT_ZH.map((z, i) => (
          <span key={z} className={w === i ? 'font-medium text-[#C8B18A]' : 'text-[#5A6973]'}>
            {z}
            {i < 2 && <span className="ml-3 text-[#4A5862]">・</span>}
          </span>
        ))}
      </div>
      <button
        type="button"
        className="w-full border px-3 py-1 text-center font-serif-tc text-[13px] font-medium tracking-[0.16em] transition-all disabled:opacity-45 2xl:py-2.5 2xl:text-[15.5px]"
        style={{
          background: ready ? '#22313F' : '#121B23',
          borderColor: ready ? '#C8B18A' : 'rgba(181,158,120,0.3)',
          color: ready ? '#F4EFE4' : '#B7C0C6',
          boxShadow: ready ? 'inset 0 -2px 0 #C8B18A' : undefined,
        }}
        disabled={!ready}
        onClick={() => ready && onOut({ kind: 'send', a: pick.A!, n: pick.N!, h: pick.H! })}
        data-testid="ch4-send"
      >
        送出給奧斯卡
      </button>
      {req.win !== 'B0' && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            className="border border-[#B59E78]/32 bg-[#121B23] px-2 py-[3px] font-serif-tc text-[11.5px] text-[#D0C9BC] hover:border-[#B59E78] hover:text-[#F4EFE4] disabled:opacity-45 2xl:px-2.5 2xl:py-1.5 2xl:text-[13.5px]"
            disabled={req.stallLeft <= 0}
            onClick={() => onOut({ kind: 'stall' })}
            data-testid="ch4-stall"
          >
            換個說法（剩{req.stallLeft}次）
          </button>
          <button
            type="button"
            className="border border-[#B59E78]/32 bg-[#121B23] px-2 py-[3px] font-serif-tc text-[11.5px] text-[#D0C9BC] hover:border-[#B59E78] hover:text-[#F4EFE4] disabled:opacity-45 2xl:px-2.5 2xl:py-1.5 2xl:text-[13.5px]"
            disabled={!req.canAskTable}
            onClick={() => onOut({ kind: 'table' })}
            data-testid="ch4-ask-table"
          >
            {req.tableOpen ? '表格已經打開' : '給我看表格'}
          </button>
          {req.extraAsk && (
            <button
              type="button"
              className="col-span-2 border border-[#B59E78]/32 bg-[#121B23] px-2 py-[3px] font-serif-tc text-[11.5px] text-[#D0C9BC] hover:border-[#B59E78] hover:text-[#F4EFE4] disabled:opacity-45 2xl:px-2.5 2xl:py-1.5 2xl:text-[13.5px]"
              disabled={extraUsed}
              onClick={() => onOut({ kind: 'extra' })}
              data-testid="ch4-extra-ask"
            >
              {req.extraAsk}
            </button>
          )}
        </div>
      )}
    </motion.div>
  )
}
